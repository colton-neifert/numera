// Run 105: pose audit of the clips Run 98 never captured: jump, land, strong (third combo hit), pull, climb, swim
// (+ sit for the skirt). Per frame: lowest leg point vs l.y (cm, < 0 = under the ground he stands on), knees and
// hands forward of hip / chest along the hero's real facing (-z rig, cm, > 0 = forward), worst thigh poke through
// the tunic skirt (cm, > 0 = through), and a side frame from his right. Sheet per clip with the numbers on it.
import { boot } from "../_r26lib.mjs";
import fs from "fs";
import { execSync } from "child_process";
const TAG = process.argv[2] || "before";
const ONLY = process.env.CLIPS ? process.env.CLIPS.split(",") : null;
const dir = `screenshots/run106/${TAG}`;
fs.mkdirSync(dir, { recursive: true });
const { browser, page, L, errors } = await boot("high", { width: 800, height: 600 });
page.on("crash", () => console.log("PAGE CRASHED"));
const key = async (k, down) => (down ? page.keyboard.down(k) : page.keyboard.up(k));
const tap = async (k, ms = 120) => { await page.keyboard.down(k); await page.waitForTimeout(ms); await page.keyboard.up(k); };
await L(async () => {
  const pick = (f) => performance.getEntriesByType("resource").map((r) => r.name).filter((n) => n.includes(f)).pop();
  window.__inp = await import(pick("/src/game/input.ts"));
  const l = window.__gameTest.live(); l.god = true; l.day = 0.4; l.hasSword = true;
});
const home = async () => {
  await L(() => { const l = window.__gameTest.live(); l.warpTo = { x: 14, z: -58 }; });
  await page.waitForTimeout(2500);
  await L(() => { const l = window.__gameTest.live(); l.yaw = 0; l.camYaw = 0; l.speed = 0; });
  await page.waitForTimeout(800);
};
const pin = (o) => L((o) => { const l = window.__gameTest.live(); for (const [k, v] of Object.entries(o)) Object.defineProperty(l, k, { configurable: true, get: v === "@phase" ? () => performance.now() * 0.005 : v === "@u" ? () => (performance.now() * 0.0012) % 1 : () => v, set: () => {} }); }, o);
const unpin = (o) => L((o) => { const l = window.__gameTest.live(); for (const [k, v] of Object.entries(o)) Object.defineProperty(l, k, { configurable: true, writable: true, value: v }); }, o);
const cap = (n, gap) => L(async ([n, gap]) => {
  const st = window.__three, l = window.__gameTest.live(), s = st.scene;
  const PROF = [[0.2, 0.11], [0.226, 0.1], [0.232, 0.03], [0.236, 0.004], [0.262, -0.025], [0.272, -0.07], [0.282, -0.13], [0.288, -0.175]];
  const R = (y) => { for (let i = 0; i < PROF.length - 1; i++) { const [r0, y0] = PROF[i], [r1, y1] = PROF[i + 1]; if (y <= y0 && y >= y1) return r0 + ((y0 - y) / (y0 - y1)) * (r1 - r0); } return null; };
  let skirt = null; s.traverse((o) => { if (!skirt && o.isMesh && o.geometry.type === "LatheGeometry" && o.geometry.parameters.points.length === 10 && Math.abs(o.geometry.parameters.points[0].x - 0.26) < 1e-6) skirt = o; });
  const g = (nm) => s.getObjectByName(nm);
  const legs = ["heroLegL", "heroLegR"].map(g);
  const out = { frames: [], m: [] };
  for (let i = 0; i < n; i++) {
    await new Promise((r) => setTimeout(r, gap)); await new Promise((r) => requestAnimationFrame(r));
    s.updateMatrixWorld(true);
    const fx = -Math.sin(l.yaw), fz = -Math.cos(l.yaw);
    const P = (o) => { const e = o.matrixWorld.elements; return [e[12], e[13], e[14]]; };
    const fwd = (a, b) => +(((a[0] - b[0]) * fx + (a[2] - b[2]) * fz) * 100).toFixed(0);
    let low = Infinity;
    for (const o of legs) o.traverse((q) => { if (!q.isMesh || !q.visible) return; const p = q.geometry.attributes.position, e = q.matrixWorld.elements;
      for (let k = 0; k < p.count; k++) { const wy = e[1] * p.getX(k) + e[5] * p.getY(k) + e[9] * p.getZ(k) + e[13]; if (wy < low) low = wy; } });
    const knee = legs.map((o) => fwd(P(o.children.find((c) => c.type === "Group" && c.children.length) ?? o), P(o)));
    const chest = P(g("heroTorso"));
    const hand = ["heroHandL", "heroHandR"].map((nm) => fwd(P(g(nm)), chest));
    let poke = -99;
    if (skirt) { const M = skirt.matrixWorld.clone().invert(); const V = new (chest.constructor === Array ? skirt.position.constructor : skirt.position.constructor)();
      for (const o of legs) { const t = o.children.find((c) => c.isMesh); if (!t) continue; const p = t.geometry.attributes.position;
        for (let k = 0; k < p.count; k++) { V.fromBufferAttribute(p, k).applyMatrix4(t.matrixWorld).applyMatrix4(M); const rr = R(V.y); if (rr === null) continue; const d = Math.hypot(V.x, V.z) - rr; if (d > poke) poke = d; } } }
    out.m.push({ low: +((low - l.y) * 100).toFixed(1), knee, hand, poke: +(poke * 105).toFixed(1), gr: l.grounded, y: +l.y.toFixed(2) });
    const cam = st.camera.clone(); const rx = Math.cos(l.yaw), rz = -Math.sin(l.yaw);
    cam.position.set(l.x + rx * 3.4, l.y + 1.0, l.z + rz * 3.4); cam.lookAt(l.x, l.y + 0.75, l.z);
    cam.fov = 42; cam.far = 2000; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    st.gl.render(s, cam); out.frames.push(st.gl.domElement.toDataURL("image/jpeg", 0.85));
  }
  return out;
}, [n, gap]);
const clips = [
  ["tuck", async () => { await pin({ grounded: false, airVy: 2, jumpStretch: 0.5 }); await page.waitForTimeout(1000); }, 150, async () => unpin({ grounded: true, airVy: 0, jumpStretch: 0 })],
  ["fall", async () => { await pin({ grounded: false, airVy: -6, jumpStretch: 0 }); await page.waitForTimeout(1000); }, 150, async () => unpin({ grounded: true, airVy: 0, jumpStretch: 0 })],
  ["jump", async () => { await L(() => { window.__inp.touchState.jumpQueued = true; }); }, 110],
  ["land", async () => { await L(() => { window.__inp.touchState.jumpQueued = true; }); await page.waitForTimeout(400); }, 110],
  ["strong", async () => { await tap("Digit1"); await page.waitForTimeout(700); await tap("KeyV"); await page.waitForTimeout(260); await tap("KeyV"); await page.waitForTimeout(260); await tap("KeyV"); }, 110],
  ["pull", async () => { await pin({ pushing: true, pulling: true }); await page.waitForTimeout(800); }, 200, async () => unpin({ pushing: false, pulling: false })],
  ["pullS", async () => { await pin({ pushing: true, pulling: true }); await key("KeyS", true); await page.waitForTimeout(800); }, 200, async () => { await key("KeyS", false); await unpin({ pushing: false, pulling: false }); }],
  ["climb", async () => { await pin({ climbing: "wall", climbV: 0.6, climbPhase: "@phase" }); await page.waitForTimeout(1200); }, 160, async () => unpin({ climbing: null, climbV: 0, climbPhase: 0 })],
  ["swim", async () => { await pin({ swim: true }); await key("KeyW", true); await page.waitForTimeout(1200); }, 160, async () => { await key("KeyW", false); await unpin({ swim: false }); }],
  ["sit", async () => { await pin({ sit: true }); await page.waitForTimeout(1500); }, 150, async () => unpin({ sit: false })],
];
const summary = {};
for (const [name, setup, gap, teardown] of clips) {
  if (ONLY && !ONLY.includes(name)) continue;
  try {
    await home(); await setup();
    const r = await cap(8, gap);
    if (teardown) await teardown();
    r.frames.forEach((u, i) => fs.writeFileSync(`${dir}/${name}-${i}.jpg`, Buffer.from(u.split(",")[1], "base64")));
    summary[name] = r.m;
    console.log(name.padEnd(7), r.m.map((m) => `[low ${m.low} knee ${m.knee} hand ${m.hand} poke ${m.poke}${m.gr ? "" : " air"}]`).join(" "));
    const lab = r.m.map((m) => `low ${m.low} poke ${m.poke} knee ${m.knee.join("/")} hand ${m.hand.join("/")}`);
    fs.writeFileSync(`${dir}/${name}-lab.json`, JSON.stringify(lab));
    execSync(`python3 -c "
import json
from PIL import Image, ImageDraw
lab=json.load(open('${dir}/${name}-lab.json'))
S=Image.new('RGB',(4*400,2*300+24),'white'); d=ImageDraw.Draw(S)
d.text((6,6),'Run 106 ${TAG} ${name}: lowest leg pt vs ground cm, thigh poke through skirt cm, knee fwd of hip cm L/R, hand fwd of chest cm L/R',fill='black')
for i in range(8):
  x,y=(i%4)*400,24+(i//4)*300; S.paste(Image.open('${dir}/${name}-'+str(i)+'.jpg').resize((400,300)),(x,y)); d.rectangle((x,y,x+400,y+16),fill='black'); d.text((x+4,y+3),lab[i],fill='yellow')
S.save('screenshots/run106/${TAG}-sheet-${name}.jpg', quality=85)"`);
  } catch (e) { console.log(name, "ERROR", String(e).slice(0, 300)); break; }
}
fs.writeFileSync(`screenshots/run106/${TAG}-audit.json`, JSON.stringify(summary, null, 1));
console.log("errors", errors.slice(0, 5));
await browser.close();
