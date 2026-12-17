import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import * as THREE from "three";
import { HERO_EAR, HERO_EAR_ROT, heroEarGeo, heroEarOutline } from "../src/game/world3d/people/heroEar.ts";
import { GLAZE_GRADIENT, PAINT_GRADE, PAINT_LAYERS, paintFinishParams, paintGlaze, painterlyOn, painterlyWarmth } from "../src/game/world3d/painterly.ts";

// NUM-67 (Kal t1297u): painted-hero ears and the iPad-safe painterly finish.
const read = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");
const hp = read("src/game/world3d/people/heroProposal.tsx");
const num = (re) => {
  const m = hp.match(re);
  assert.ok(m, String(re));
  return m.slice(1).map(Number);
};
const [, hcY] = num(/export const HEAD_C = V\(([-\d.]+), ([-\d.]+), ([-\d.]+)\)/);
const [, hrY] = num(/export const HEAD_R = V\(([-\d.]+), ([-\d.]+), ([-\d.]+)\)/);
const [eyeY] = num(/export const EYE_Y = ([-\d.]+);/);
const SKIN = hp.match(/skin: "(#[0-9a-f]{6})"/)[1];

describe("NUM-67 hero ears: rounded human ears like the painting", () => {
  const g = heroEarGeo(SKIN);
  const st = g.userData.earStats;

  it("human-ear size and proportions (about 4.5 cm tall, taller than wide)", () => {
    assert.ok(st.height > 0.04 && st.height < 0.05, "height " + st.height);
    const r = st.height / st.width;
    assert.ok(r > 1.5 && r < 2.1, "height / width " + r);
  });

  it("lies close to the head (thin), not sticking out", () => {
    assert.ok(st.depth < 0.0065, "depth " + st.depth);
    assert.ok(st.depth < 0.3 * st.width);
  });

  it("round on top, never pointy", () => {
    const pts = Array.from({ length: 720 }, (_, i) => heroEarOutline((i / 720) * Math.PI * 2));
    const top = pts.filter(([, y]) => y > 0.85 * HERO_EAR.up);
    const span = Math.max(...top.map(([x]) => x)) - Math.min(...top.map(([x]) => x));
    assert.ok(span > 0.35 * st.width, "top span " + span);
    // no sharp corner anywhere on the outline: turning angle between neighbours stays small
    for (let i = 0; i < pts.length; i += 6) {
      const a = pts[(i - 6 + pts.length) % pts.length], b = pts[i], c = pts[(i + 6) % pts.length];
      const u = [b[0] - a[0], b[1] - a[1]], v = [c[0] - b[0], c[1] - b[1]];
      const cos = (u[0] * v[0] + u[1] * v[1]) / (Math.hypot(...u) * Math.hypot(...v));
      assert.ok(cos > 0.75, "corner at " + i + " cos " + cos.toFixed(3));
    }
  });

  it("one closed, watertight mesh", () => {
    const idx = g.getIndex().array;
    const edges = new Map();
    for (let t = 0; t < idx.length; t += 3)
      for (let e = 0; e < 3; e++) {
        const a = idx[t + e], b = idx[t + ((e + 1) % 3)];
        const k = a < b ? a + "_" + b : b + "_" + a;
        edges.set(k, (edges.get(k) ?? 0) + 1);
      }
    for (const [k, n] of edges) assert.equal(n, 2, "edge " + k);
  });

  it("shaded like his skin: vertex colours on the face material, darker bowl, rosy rim", () => {
    const col = g.getAttribute("color");
    assert.ok(col && col.count === g.getAttribute("position").count);
    let lo = 9, hi = 0;
    for (let i = 0; i < col.count; i++) for (const v of [col.getX(i), col.getY(i), col.getZ(i)]) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
    assert.ok(lo > 0.5 && hi < 1.2, "multipliers stay near the skin colour " + lo + " " + hi);
    assert.ok(st.bowlMul < st.rimMul, "bowl darker than rim");
    assert.ok(st.bowlMul < 0.85);
  });

  it("sits low on the side of the head, top tucked under the hair, lobe showing", () => {
    const noseBase = hcY - 0.33 * hrY;
    assert.ok(HERO_EAR.y > noseBase && HERO_EAR.y < eyeY, "centre between nose base and eye line");
    assert.ok(HERO_EAR.y + HERO_EAR.up > hcY, "top reaches up under the over-ear locks");
    assert.ok(HERO_EAR.y - HERO_EAR.down < hcY - 0.03, "lower half shows below the hair");
    assert.ok(HERO_EAR.z > 0, "just behind the midline (his face looks -Z in code)");
  });

  it("opening faces out and a little FORWARD (-Z, he faces backward in code); helix at the back", () => {
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(...HERO_EAR_ROT));
    const out = new THREE.Vector3(0, 0, 1).applyQuaternion(q);
    const back = new THREE.Vector3(1, 0, 0).applyQuaternion(q);
    assert.ok(out.x < -0.9, "left ear points out to -X");
    assert.ok(out.z < -0.1 && out.z > -0.45, "turned a little toward his face");
    assert.ok(back.z > 0.85, "ear-local back edge goes to the back of the head");
  });

  it("HeadPart draws one ear mesh per side on the head's skin material (no separate inner material)", () => {
    const head = hp.slice(hp.indexOf("function HeadPart"), hp.indexOf("function HeadPart") + 4500);
    // Run 547 CUSTOMIZER: the head's skin material can take the picked skin tone (skinMat(true, tint)); the ears still
    // share that one head skin material (no separate inner material).
    assert.match(head, /const skin = skinMat\(true, tint\);/);
    assert.match(head, /geometry=\{G\.heroEar\} material=\{skin\}/);
    assert.match(head, /scale=\{\[-sd, 1, 1\]\}/);
    assert.ok(!/G\.ear\./.test(head), "old three-part ear gone from the hero");
    assert.ok(!/plain\("#d99c84"\)/.test(head));
    assert.match(hp, /heroEar: heroEarGeo\(C\.skin\)/);
    assert.ok(!/Material\(/.test(read("src/game/world3d/people/heroEar.ts")), "no new material in the ear module");
  });
});

describe("NUM-67 painterly look stays iPad-safe", () => {
  it("warm grade is full by day, gone at night, softer in rain", () => {
    assert.equal(painterlyWarmth(0), 1);
    assert.equal(painterlyWarmth(0.25), 1);
    assert.equal(painterlyWarmth(1), 0);
    assert.ok(painterlyWarmth(0, true) < 0.5);
  });

  it("grade targets are warm (red over blue) except the softened day zenith", () => {
    for (const k of ["sun", "sky", "gnd", "haze", "bg", "fill", "cloudShadeEve"]) {
      const c = new THREE.Color(PAINT_GRADE[k]);
      assert.ok(c.r > c.b, k);
    }
    const z = new THREE.Color(PAINT_GRADE.zenithDay), old = new THREE.Color("#3380e2");
    const sat = (c) => { const h = {}; c.getHSL(h); return h.s; };
    assert.ok(sat(z) < sat(old), "softer blue than the old zenith");
  });

  it("glaze: none indoors or at night, eases out in the golden hour, 0.05 steps", () => {
    assert.equal(paintGlaze(0, 0, true), 0);
    assert.equal(paintGlaze(1, 0, false), 0);
    assert.equal(paintGlaze(0, 0, false), 1);
    assert.ok(paintGlaze(0.2, 0.8, false) < 0.3);
    for (const d of [0, 0.1, 0.33, 0.47, 0.5]) for (const gl of [0, 0.3, 0.7]) {
      const v = paintGlaze(d, gl, false);
      assert.ok(Math.abs(v * 20 - Math.round(v * 20)) < 1e-9);
    }
    assert.match(GLAZE_GRADIENT, /^linear-gradient/);
  });

  it("Low / iPad: at most two plain normal-blend layers; High at most three", () => {
    assert.ok(PAINT_LAYERS.low.length <= 2);
    for (const l of PAINT_LAYERS.low) assert.equal(l.blend, "normal");
    assert.ok(PAINT_LAYERS.high.length <= 3);
    assert.ok(paintFinishParams("low", false).vignette < 0.3);
    assert.ok(paintFinishParams("low", true).vignette < paintFinishParams("low", false).vignette);
    assert.equal(painterlyOn("?nopaint"), false);
    assert.equal(painterlyOn("?quality=low"), true);
  });

  it("no shaders, passes or per-frame work added: CSS only, static, no filters", () => {
    const pf = read("src/game/world3d/PainterlyFinish.tsx");
    const pt = read("src/game/world3d/painterly.ts");
    const code = (s) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");
    for (const s of [code(pf), code(pt)]) {
      assert.ok(!/ShaderMaterial|onBeforeCompile|EffectComposer|WebGLRenderTarget|from "three"|@react-three/.test(s), "no WebGL in the finish");
      assert.ok(!/useFrame|requestAnimationFrame/.test(s), "nothing per frame");
      assert.ok(!/backdrop-?filter|backdropFilter|\bfilter:/.test(s), "no CSS filters (expensive on iPad)");
    }
    assert.match(pf, /pointer-events-none/);
    assert.match(pf, /setInterval\(tick, 1000\)/);
    const wc = read("src/game/world3d/WorldCanvas.tsx");
    assert.ok(!/EffectComposer/.test(wc), "still no post-processing composer");
    assert.match(wc, /<PainterlyFinish tier=\{tier === "high" \? "high" : "low"\} dungeon=\{isDungeon\(worldId\)\} \/>/);
    assert.match(wc, /const paintK = worldId === "meadow" && !studio && !live\.house && !live\.dungeon && !live\.charView \? painterlyWarmth\(dusk, live\.raining\) : 0;/);
    assert.match(wc, /const paintGold = Math\.max\(0, 1 - 4 \* atmo\.glow\);/);
  });
});
