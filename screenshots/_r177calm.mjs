// Run 177 ANIMAL_CALM probe: walk up to the horse / a hen (must stay calm), short sprint from close (calm),
// long unbroken run from far (they move off at a natural pace). Drives the hero with a fake gamepad stick.
import { boot } from "./_r23lib.mjs";
import fs from "fs";
const OUT = "screenshots/run177/animals";
fs.mkdirSync(OUT, { recursive: true });
const { browser, page, errors, L } = await boot("low", { width: 480, height: 320 });
await L(() => {
  window.__pad = { x: 0, y: 0 };
  navigator.getGamepads = () => [{ connected: true, mapping: "standard", axes: [window.__pad.x, window.__pad.y, 0, 0], buttons: [] }];
  const g = window.__gameTest; g.set({ hasSword: true, world: "overworld" });
  const l = g.live(); l.day = 0.42; l.god = true;
});
await page.waitForTimeout(1500);
await L(() => { window.__gameTest.live().warpTo = { x: 10, z: -100 }; });
await page.waitForTimeout(4000);
console.log("village", JSON.stringify(await L(() => { const l = window.__gameTest.live(); return { hx: l.x, hz: l.z, horse: [l.horseX, l.horseZ], hens: Object.keys(l.chickens).length }; })));
const out = {};
console.log("booted", new Date().toISOString());
async function trial(name, target, startD, push, secs, approachAxis = [1, 0], tsrc = null) {
  console.log("trial", name, new Date().toISOString());
  // target(): returns {x,z} of the animal in page
  const t0 = await L(target);
  if (!Number.isFinite(t0?.x)) { console.log("no target", name, t0); out[name] = { missing: true }; return; }
  const sx = t0.x + approachAxis[0] * startD, sz = t0.z + approachAxis[1] * startD;
  await L(([x, z]) => { const l = window.__gameTest.live(); l.warpTo = { x, z }; l.horseFlee = 0; if (window.__henDebug) window.__henDebug.chased = 0; }, [sx, sz]);
  await page.waitForTimeout(1600);
  const a0 = await L(target);
  const res = await L(async ({ push, secs, tsrc }) => {
    const target = eval(tsrc);
    const l = window.__gameTest.live();
    const rows = [];
    const start = l.playT;
    const realStart = performance.now();
    let prev = target();
    return await new Promise((done) => {
      const tick = () => {
        const p = target();
        const dx = p.x - l.x, dz = p.z - l.z, d = Math.hypot(dx, dz);
        // steer the fake stick so the camera-relative wish points at the animal (don't touch l.yaw)
        const cam = window.__three.camera; const fw = cam.getWorldDirection(new cam.position.constructor());
        const v = Math.atan2(-fw.x, -fw.z);
        const ux = dx / (d || 1), uz = dz / (d || 1);
        const T = -(Math.sin(v) * ux + Math.cos(v) * uz), S = -Math.cos(v) * ux + Math.sin(v) * uz;
        const k = d < 1.6 ? 0 : push;
        window.__pad.y = -T * k; window.__pad.x = -S * k;
        const t = l.playT - start;
        rows.push({ t: +t.toFixed(2), d: +d.toFixed(2), hs: +l.groundSpeed.toFixed(2), ax: +p.x.toFixed(2), az: +p.z.toFixed(2), flee: +(l.horseFlee ?? 0).toFixed(2), hen: window.__henDebug?.chased ?? 0, st: p.st, hx: +l.x.toFixed(1), hz: +l.z.toFixed(1) });
        prev = p;
        if (t > secs || performance.now() - realStart > 150000) { window.__pad.y = 0; window.__pad.x = 0; done(rows); } else requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
  }, { push, secs, tsrc: tsrc || `(${target.toString()})` });
  // animal speed (max over 0.5 s windows) and total displacement
  let vmax = 0; for (let i = 0; i < res.length; i++) { const j = res.findIndex((r) => r.t >= res[i].t + 0.5); if (j < 0) break; vmax = Math.max(vmax, Math.hypot(res[j].ax - res[i].ax, res[j].az - res[i].az) / (res[j].t - res[i].t)); }
  const last = res[res.length - 1];
  const moved = Math.hypot(last.ax - a0.x, last.az - a0.z);
  const heroMax = Math.max(...res.map((r) => r.hs));
  const minD = Math.min(...res.map((r) => r.d));
  const fled = name.startsWith("hen")
    ? (last.hen > (res[0].hen ?? 0)) || (vmax > 2.0 && moved > 2.0)
    : res.some((r) => r.flee > 0.05);
  out[name] = { startD, push, heroMax: +heroMax.toFixed(2), minD, animalMoved: +moved.toFixed(2), animalVmax: +vmax.toFixed(2), fled, frames: res.length, heroEnd: [last.hx, last.hz] };
  await page.screenshot({ path: `${OUT}/${name}.png` });
  console.log(name, JSON.stringify(out[name]));
}
const horse = () => { const l = window.__gameTest.live(); return { x: l.horseX, z: l.horseZ }; };
const hen = () => {
  const l = window.__gameTest.live();
  let best = null, bestD = 1e9;
  for (const [k, c] of Object.entries(l.chickens)) {
    if (!k.startsWith("c") || !c) continue;
    const d = Math.hypot(l.x - c.x, l.z - c.z);
    if (d < bestD) { bestD = d; best = { x: c.x, z: c.z, st: k }; }
  }
  return best || { x: NaN, z: NaN, st: "" };
};
// Open ground for the horse runs (the paddock fences block a long straight run): leave her out in the field.
await L(() => { const l = window.__gameTest.live(); l.horseLeft = { x: -40, z: 40 }; l.horseX = -40; l.horseZ = 40; l.warpTo = { x: -28, z: 40 }; });
await page.waitForTimeout(4000);
await trial("horse-walk-up", horse, 12, 0.42, 9);
out.horseMountPrompt = await L(() => { const l = window.__gameTest.live(); return { d: Math.hypot(l.x - l.horseX, l.z - l.horseZ), hint: l.hint, near: l.nearHorse ?? null }; });
await trial("horse-close-sprint", horse, 8, 1, 2.5);
await trial("horse-long-run", horse, 34, 1, 4.5);
await L(() => { window.__gameTest.live().warpTo = { x: 10, z: -100 }; });
await page.waitForTimeout(5000);
const hen0 = await L(hen);
if (!Number.isFinite(hen0?.x)) { console.log("no hen"); out["hen-walk-up"] = { missing: true }; }
else {
  await L((k) => { window.__calmHenKey = k; }, hen0.st);
  const pinned = () => {
    const l = window.__gameTest.live();
    const c = l.chickens[window.__calmHenKey];
    return c ? { x: c.x, z: c.z, st: window.__calmHenKey } : { x: NaN, z: NaN, st: "" };
  };
  await trial("hen-walk-up", pinned, 10, 0.42, 7, [1, 0]);
  await trial("hen-long-run", pinned, 32, 1, 4.5, [1, 0]);
}
const ok = (k) => out[k] && !out[k].missing;
const pass = ok("horse-walk-up") && ok("hen-walk-up") && ok("horse-long-run") && !out["horse-walk-up"].fled && out["horse-walk-up"].minD < 2.6 && !out["horse-close-sprint"].fled && out["horse-long-run"].fled && out["horse-long-run"].animalVmax < 6.5 && !out["hen-walk-up"].fled && out["hen-long-run"].fled && out["hen-walk-up"].minD < 2.5;
out.errors = errors.slice(0, 10);
fs.writeFileSync(`${OUT}/result.json`, JSON.stringify(out, null, 2));
console.log(pass ? "RESULT PASS" : "RESULT FAIL");
await browser.close();
