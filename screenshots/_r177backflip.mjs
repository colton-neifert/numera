// Run 177 BACKFLIP_REAL probe: frozen key frames (qaFlipPose) + a real locked-on backflip sampled per frame.
import { boot } from "./_r23lib.mjs";
import fs from "fs";

const OUT = "screenshots/run177/backflip";
fs.mkdirSync(OUT, { recursive: true });
const { browser, page, errors, L } = await boot("low", { width: 960, height: 640 });
await page.addStyleTag({ content: "body *{visibility:hidden!important} canvas{visibility:visible!important}" });
const out = {};

await L(() => {
  const g = window.__gameTest;
  g.set({ hasSword: true, world: "overworld" });
  const l = g.live();
  l.day = 0.42;
  l.god = true;
  l.warpTo = { x: -21, z: -38 };
});
await page.waitForTimeout(2200);
// Side camera on the hero's LEFT (a bit in front), so the left leg is the near one.
const setCam = (o = {}) => L((o) => {
  const l = window.__gameTest.live();
  const sc = window.__three.scene;
  const V = sc.position.constructor;
  const a = new V(), b = new V();
  sc.getObjectByName("heroLegL").getWorldPosition(a);
  sc.getObjectByName("heroLegR").getWorldPosition(b);
  // the body's own left (L hip minus R hip) and forward, measured once standing (o.axes keeps them for later frames)
  let lx = a.x - b.x, lz = a.z - b.z;
  const n = Math.hypot(lx, lz) || 1; lx /= n; lz /= n;
  if (o.axes) [lx, lz] = o.axes;
  const fx = -lz, fz = lx;
  const ang = o.ang ?? 0.7; // 0 = pure left side, + swings round toward his front
  const cx = Math.cos(ang) * lx + Math.sin(ang) * fx, cz = Math.cos(ang) * lz + Math.sin(ang) * fz;
  const ax = l.x - fx * (o.back ?? 0.45), az = l.z - fz * (o.back ?? 0.45);
  const d = o.d ?? 3.9;
  l.shotCam = { x: ax + cx * d, y: l.y + (o.cy ?? 1.35), z: az + cz * d, lx: ax, ly: l.y + (o.ly ?? 1.1), lz: az };
  return { axes: [lx, lz], yaw: l.yaw };
}, o);

// Frozen key frames at a clear spot (not locked; the freeze hook poses him regardless), fixed facing.
await L(() => { const l = window.__gameTest.live(); l.warpTo = { x: -30, z: -47 }; });
await page.waitForTimeout(1500);
await L(() => { const l = window.__gameTest.live(); l.yaw = 0.6; l.camYaw = 0.6; });
await page.waitForTimeout(300);
const PRE = 0.09, AIR = (2 * 7.26) / 26.4, RF = 0.085;
const frames = [
  ["crouch", PRE * 0.95, { ly: 0.85, cy: 1.1, ang: 0.2, d: 3.4 }],
  ["takeoff", PRE + 0.06, { ly: 1.25, cy: 1.35, ang: 0.3 }],
  ["midair-left-leg-higher", PRE + AIR * 0.3, { ly: 1.75, cy: 2.3, ang: 0.6, back: 0.6 }],
  ["left-foot-land", PRE + AIR + 0.005, { ly: 0.95, cy: 1.15, ang: 0.45, d: 3.7 }],
  ["right-foot-land", PRE + AIR + RF + 0.004, { ly: 0.95, cy: 1.15, ang: 0.45, d: 3.7 }],
];
out.frozen = {};
out.camAxes = await setCam();
for (const [name, s, cam] of frames) {
  await setCam({ ...cam, axes: out.camAxes.axes });
  out.frozen[name] = await L((s) => window.__controlsTest.qaFlipPose(s), s);
  await page.waitForTimeout(2500); // swiftshader runs ~2-3 fps here: give the joint easing time to settle
  out.frozen[name].measured = await L(() => {
    const sc = window.__three.scene;
    const l = window.__gameTest.live();
    const V = sc.position.constructor;
    const v = new V();
    const low = (name) => {
      const leg = sc.getObjectByName(name);
      if (!leg) return null;
      let m = Infinity;
      leg.traverse((o) => {
        if (!o.isMesh || !o.visible) return;
        const p = o.geometry.attributes.position;
        for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld); if (v.y < m) m = v.y; }
      });
      return +(m - l.y).toFixed(3);
    };
    return { L: low("heroLegL"), R: low("heroLegR") };
  });
  await page.screenshot({ path: `${OUT}/${name}.png` });
}
await L(() => window.__controlsTest.qaFlipPose(null));
await page.waitForTimeout(400);

await L(() => { window.__gameTest.live().shotCam = null; });
const foe = await L(() => {
  const l = window.__gameTest.live();
  const p = l.foeTrack["meadow-e1"];
  return p ? { id: "meadow-e1", x: p.x, z: p.z } : Object.entries(l.foeTrack || {}).map(([id, p]) => ({ id, x: p.x, z: p.z }))[0] || null;
});
await L((f) => { const l = window.__gameTest.live(); l.warpTo = { x: f.x - 5.5, z: f.z }; }, foe);
await page.waitForTimeout(1600);
await L((f) => {
  const l = window.__gameTest.live();
  const p = l.foeTrack[f.id] || f;
  l.yaw = Math.atan2(-(p.x - l.x), -(p.z - l.z));
  l.camYaw = l.yaw;
}, foe);
await page.waitForTimeout(250);
await page.keyboard.press("KeyZ");
await page.waitForTimeout(500);
out.lock = await L(() => window.__controlsTest.getTarget());

// Real flip: S + jump while locked; sample every rendered frame.
await L(() => {
  window.__flipLog = [];
  const sc = window.__three.scene;
  const V = sc.position.constructor;
  const v = new V();
  const low = (name) => {
    const leg = sc.getObjectByName(name);
    let m = Infinity;
    leg.traverse((o) => {
      if (!o.isMesh || !o.visible) return;
      const p = o.geometry.attributes.position;
      for (let i = 0; i < p.count; i += 3) { v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld); if (v.y < m) m = v.y; }
    });
    return m;
  };
  const t0 = performance.now();
  const tick = () => {
    const l = window.__gameTest.live();
    const g = window.__three.scene.getObjectByName("heroLegL");
    const ch = []; { let o = g; for (let k = 0; k < 4 && o; k++) { o = o.parent; if (o) ch.push(+o.position.y.toFixed(3)); } }
    window.__flipLog.push({ ch, sq: +l.landSquash.toFixed(2), ms: Math.round(performance.now() - t0), hop: l.hop ? l.hop.kind : null, ht: l.hop ? +l.hop.t.toFixed(3) : null, up: l.hop ? !!l.hop.up : null, gr: l.grounded, land: +l.flipLand.toFixed(3), y: +l.y.toFixed(3), L: g ? +(low("heroLegL") - l.y).toFixed(3) : null, R: g ? +(low("heroLegR") - l.y).toFixed(3) : null });
    if (performance.now() - t0 < 13000) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
});
const flips0 = await L(() => window.__controlsTest.getHop().flips);
await L(() => window.__controlsTest.setKeys(["KeyS"]));
await page.waitForTimeout(80);
await L(() => window.__controlsTest.jump());
await page.waitForTimeout(120);
await L(() => window.__controlsTest.setKeys([]));
await page.waitForTimeout(13200);
out.log = await L(() => window.__flipLog);
out.hop = await L(() => window.__controlsTest.getHop());
out.flipped = out.hop.flips > flips0 && out.hop.last?.kind === "back" && out.hop.last?.landed;
await L(() => { window.__gameTest.live().shotCam = null; });

// Summaries from the real run
const log = out.log;
const airF = log.filter((r) => r.hop === "back" && r.up && !r.gr);
const crouchF = log.filter((r) => r.hop === "back" && !r.up);
const touch = log.findIndex((r, i) => i > 0 && log[i - 1].hop === "back" && r.hop == null);
out.summary = {
  frames: log.length,
  crouchFrames: crouchF.length,
  airFrames: airF.length,
  touchIdx: touch,
  atTouch: touch >= 0 ? log.slice(Math.max(0, touch - 2), touch + 8) : null,
  midAir: airF.length ? airF[Math.floor(airF.length / 2)] : null,
};
fs.writeFileSync(`${OUT}/result.json`, JSON.stringify({ ...out, errors }, null, 2));
console.log(JSON.stringify({ camAxes: out.camAxes, camDbg: out.camDbg, frozen: out.frozen, summary: out.summary, flipped: out.flipped, lock: out.lock?.id, errors: errors.slice(0, 5) }, null, 2));
await browser.close();
