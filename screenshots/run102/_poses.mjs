// Run 102 (copy of run101/_poses.mjs): faint (held at full slump), push (brace through a step) and hurt (held mid-flinch), in game, side view.
// Measures the lowest vertex of each leg vs the same with the hero standing idle (0 = on the ground,
// negative = sunk into it). Usage: node _poses.mjs before|after [POSES=faint,push,hurt]
import { boot } from "../_r26lib.mjs";
import fs from "fs";
import { execSync } from "child_process";
const TAG = process.argv[2] || "before";
const POSES = (process.env.POSES || "faint,push,hurt").split(",");
const { browser, page, L, errors } = await boot("high", { width: 800, height: 600 });
await L(() => { const l = window.__gameTest.live(); l.god = true; l.day = 0.4; l.warpTo = { x: 14, z: -58 }; });
await page.waitForTimeout(3000);
await L(() => { const l = window.__gameTest.live(); l.yaw = 0; l.camYaw = 0; l.speed = 0; });
await page.waitForTimeout(1500);
const measure = () => L(() => {
  const s = window.__three.scene, l = window.__gameTest.live();
  return ["heroLegL", "heroLegR"].map((nm) => { const o = s.getObjectByName(nm); o.updateWorldMatrix(true, true); let minY = Infinity;
    o.traverse((m) => { if (!m.isMesh || !m.visible) return; const p = m.geometry.attributes.position, e = m.matrixWorld.elements;
      for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); const wy = e[1] * x + e[5] * y + e[9] * z + e[13]; if (wy < minY) minY = wy; } });
    return minY - l.y; });
});
const shot = (side = 1) => L((side) => { const st = window.__three, l = window.__gameTest.live(); const cam = st.camera.clone(); cam.position.set(l.x + 3.0 * side, l.y + 0.8, l.z); cam.lookAt(l.x, l.y + 0.55, l.z); cam.fov = 40; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); st.gl.render(st.scene, cam); return st.gl.domElement.toDataURL("image/jpeg", 0.88); }, side);
const pin = (o) => L((o) => { const l = window.__gameTest.live(); for (const [k, v] of Object.entries(o)) Object.defineProperty(l, k, { configurable: true, get: typeof v === "string" && v.startsWith("fn:") ? new Function("return " + v.slice(3)) : () => v, set: () => {} }); }, o);
const unpin = (o) => L((o) => { const l = window.__gameTest.live(); for (const [k, v] of Object.entries(o)) Object.defineProperty(l, k, { configurable: true, writable: true, value: v }); }, o);
if (process.env.FY) await L((fy) => { globalThis.__faintY = fy; }, Number(process.env.FY));
const base = await measure();
console.log("standing lowest", base.map((v) => v.toFixed(3)));
const out = {};
const poses = {
  faint: [{ passedOut: true, wakeT: 1.0 }, { passedOut: false, wakeT: 0 }, [0, 0, 0, 0, 0, 0]],
  push: [{ pushBrace: true, pushU: "fn:window.__pu" }, { pushBrace: false, pushU: 0 }, [0, 0.25, 0.5, 0.75]],
  hurt: [{ hurtT: 0.3 }, { hurtT: 0 }, [0]],
};
for (const p of POSES) {
  const [on, off, us] = poses[p];
  await L(() => { window.__pu = 0; });
  await pin(on);
  await page.waitForTimeout(2500);
  out[p] = [];
  for (const [i, u] of us.entries()) {
    await L((u) => { window.__pu = u; }, u);
    await page.waitForTimeout(1200);
    const ly = await L(() => +window.__gameTest.live().y.toFixed(3)); const m = (await measure()).map((v, k) => +((v - base[k]) * 100).toFixed(1)); m.push(ly);
    out[p].push({ u, cmBelow: m });
    for (const sd of [1, -1]) fs.writeFileSync(`screenshots/run102/${TAG}-${p}-${i}-${sd > 0 ? "r" : "l"}.jpg`, Buffer.from((await shot(sd)).split(",")[1], "base64"));
  }
  await unpin(off);
  await page.waitForTimeout(800);
  console.log(p, JSON.stringify(out[p]));
}
fs.writeFileSync(`screenshots/run102/${TAG}-poses.json`, JSON.stringify({ base, out }, null, 1));
console.log("errors", errors.slice(0, 3));
await browser.close();
