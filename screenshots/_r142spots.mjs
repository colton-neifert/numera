// Run 142: _r140spots with fog culling off then on (window.__fogCull) for the same spots, same build.
// Run 140: which overworld spots cost most on iPad? Own camera at eye height (1.7 m over ground) at each spot, 4 headings,
// one gl.render each; gl.info calls/triangles (main pass + shadow), and main-pass draws per geometry+material via onBeforeRender.
import { boot } from "./_r26lib.mjs";
import fs from "fs";
const { browser, page, L } = await boot(process.env.GFX || "high", { width: 1024, height: 768 });
await page.waitForFunction(() => window.__gameTest && window.__three, null, { timeout: 90000 });
await L(() => window.__gameTest.enter("meadow"));
await page.waitForTimeout(14000);
const extra = JSON.parse(process.env.SPOTS || "[]");
const r = await L(async ([extra, detail]) => {
  const ent = performance.getEntriesByType("resource").map((e) => e.name);
  const f = await import(ent.filter((n) => n.includes("/src/game/world3d/field.ts")).pop());
  const { gl, scene, camera } = window.__three;
  const cam = camera.clone(); cam.aspect = 1024 / 768; cam.updateProjectionMatrix();
  const spots = extra.length ? extra : [["village", 0, -130], ["keep", 0, 60], ["bazaar", 0, 40], ["bridge", 0, -250], ["giantTree", 270, 20], ["wildPond", 268, -420], ["farPond", -248, 310], ["mirrorLake", -2100, 1320]];
  if (!extra.length) for (let x = -800; x <= 800; x += 400) for (let z = -800; z <= 800; z += 400) spots.push([`g${x},${z}`, x, z]);
  const cnt = new Map(); let counting = false;
  scene.traverse((o) => { if (!o.isMesh) return; const prev = o.onBeforeRender; const m = Array.isArray(o.material) ? o.material[0] : o.material;
    const key = (o.isInstancedMesh ? "I:" : "") + o.geometry.type + ":" + o.geometry.uuid.slice(0, 6) + ":" + (m?.color ? "#" + m.color.getHexString() : m?.type);
    o.onBeforeRender = function (...a) { if (counting) { const e = cnt.get(key) || { key, n: 0, x: Math.round(o.matrixWorld.elements[12]), z: Math.round(o.matrixWorld.elements[14]) }; e.n++; cnt.set(key, e); } return prev.apply(this, a); }; });
  const out = [];
  const fc = window.__fogCull; const far = scene.fog?.far;
  for (const [name0, x, z] of spots) for (const mode of ["off", "on"]) {
    const name = name0 + ":" + mode; fc.enable(mode === "on");
    let calls = 0, tris = 0; cnt.clear(); let hid = 0;
    for (const yaw of [0, 90, 180, 270]) {
      const a = (yaw * Math.PI) / 180; const y = f.fieldHeight(x, z) + 1.7;
      cam.position.set(x, y, z); cam.lookAt(x + Math.sin(a) * 10, y - 0.6, z + Math.cos(a) * 10); cam.updateMatrixWorld();
      if (mode === "on") hid = fc.at(x, y, z);
      gl.info.autoReset = false; gl.info.reset(); counting = true; gl.render(scene, cam); counting = false;
      calls += gl.info.render.calls; tris += gl.info.render.triangles;
    }
    gl.info.autoReset = true;
    const top = [...cnt.values()].sort((a, b) => b.n - a.n).slice(0, detail);
    out.push({ name: name + ` (fog.far ${Math.round(far)}, hidden ${hid})`, x, z, calls: Math.round(calls / 4), tris: Math.round(tris / 4), top });
  }
  return out;
}, [extra, +(process.env.DETAIL || 0)]);

const lines = r.map((s) => `${s.name.padEnd(40)} ${String(s.x).padStart(6)},${String(s.z).padStart(6)}  drawCalls ${String(s.calls).padStart(5)}  tris ${String(s.tris).padStart(7)}` + (s.top.length ? "\n" + s.top.map((e) => `      ${String(e.n / 4).padStart(5)} /view ${e.key} first at ${e.x},${e.z}`).join("\n") : ""));
fs.writeFileSync(process.env.OUT || "/workspace/r140/spots.txt", lines.join("\n") + "\n");
console.log(lines.join("\n"));
await browser.close();
