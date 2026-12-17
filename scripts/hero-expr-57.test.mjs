// NUM-57 HERO_EXPRESSIONS (Kal t1251u): the current hero's facial expressions (neutral, happy, surprised, scared,
// determined, squint, hurt) and hand gestures (wave, reach, fists, handsOut, shieldFace, cower), the tall-grass face
// shield (left hand up in front of his face, slight squint, head turned back a little) that fades in and out and gives
// way to sword / bow / climbing / gliding / riding, the cutscene cue (setHeroCue) and the old Brief-7 expression names,
// plus the mouth morph targets (same vertex counts as their base mesh). The .ts/.tsx modules load through
// scripts/_tsxregister.mjs in a child process.
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

const ROOT = new URL("..", import.meta.url).pathname.replace(/\/$/, "");
const read = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");

function probe(code) {
  const pre = 'globalThis.window={location:{search:""},localStorage:{getItem:()=>null,setItem(){}},addEventListener(){}};globalThis.localStorage=window.localStorage;console.warn=()=>{};';
  const raw = execFileSync(process.execPath, ["--import", "./scripts/_tsxregister.mjs", "--input-type=module", "-e", pre + "const ROOT=" + JSON.stringify(ROOT) + ";" + code], { cwd: ROOT, encoding: "utf8", maxBuffer: 1 << 26 });
  return JSON.parse(raw.trim().split("\n").pop());
}

const LIB = `
  const E = await import(ROOT + "/src/game/world3d/heroExpr.ts");
  const DT = 1 / 60;
  const run = (st, i, secs) => { for (let t = 0; t < secs; t += DT) E.stepHeroFace(st, i, DT, () => 0.5); return st; };
  const inp = (o = {}) => Object.assign(E.newInputs(), { blink: false }, o);
`;

test("NUM-57: all seven expressions trigger from their gameplay inputs and blend cleanly", () => {
  const R = probe(LIB + `
    const out = {};
    const cases = {
      neutral: {},
      happy: { happy: true },
      surprised: { startle: 1 },
      scared: { quake: true },
      determined: { fight: true },
      squint: { grass: 1 },
      hurt: { hurt: true },
    };
    for (const [name, o] of Object.entries(cases)) {
      const st = E.newHeroFace();
      const i = inp(o);
      let maxStep = 0, prev = st.w[E.HERO_EXPRS.indexOf(name)];
      for (let t = 0; t < 1.0; t += DT) {
        E.stepHeroFace(st, i, DT, () => 0.5);
        const w = st.w[E.HERO_EXPRS.indexOf(name)];
        maxStep = Math.max(maxStep, Math.abs(w - prev)); prev = w;
      }
      const k = E.HERO_EXPRS.indexOf(name);
      out[name] = { expr: st.expr, w: st.w[k], sum: [...st.w].reduce((a, b) => a + b, 0), maxStep, face: { ...st.face } };
    }
    // A switch from happy to hurt never jumps: weights move a little each frame.
    const st = E.newHeroFace();
    run(st, inp({ happy: true }), 1.5);
    const hurt = inp({ hurt: true });
    let jump = 0, last = [...st.w];
    for (let t = 0; t < 0.6; t += DT) { E.stepHeroFace(st, hurt, DT, () => 0.5); for (let e = 0; e < st.w.length; e++) jump = Math.max(jump, Math.abs(st.w[e] - last[e])); last = [...st.w]; }
    console.log(JSON.stringify({ out, jump, exprs: E.HERO_EXPRS, poses: E.EXPR_POSES }));
  `);
  assert.deepEqual([...R.exprs], ["neutral", "happy", "surprised", "scared", "determined", "squint", "hurt"]);
  for (const name of R.exprs) {
    const o = R.out[name];
    assert.equal(o.expr, name, name + " triggers");
    assert.ok(o.w > 0.97, name + " weight " + o.w);
    assert.ok(Math.abs(o.sum - 1) < 1e-3, name + " weights sum " + o.sum);
    assert.ok(o.maxStep < 0.35, name + " blends, max step " + o.maxStep);
    for (const v of Object.values(o.face)) assert.ok(Number.isFinite(v));
  }
  assert.ok(R.jump < 0.4, "happy -> hurt jump " + R.jump);
  // Each expression is visually distinct from neutral.
  const N = R.poses.neutral;
  for (const name of R.exprs.slice(1)) assert.ok(Object.keys(N).some((k) => N[k] !== R.poses[name][k]), name + " differs from neutral");
  // Determined: inner brows angled down toward the nose (tilt + = inner ends down).
  assert.ok(R.poses.determined.browTilt > 0.2 && R.poses.determined.browY < 0);
  // Surprised / scared: wide eyes with a smaller iris (more white showing).
  assert.ok(R.poses.surprised.eyeOpen > 1 && R.poses.surprised.iris < 1 && R.poses.scared.iris < 1);
  assert.ok(R.poses.squint.eyeOpen < 0.7 && R.poses.hurt.eyeOpen < 0.4);
});

test("NUM-57: all six hand gestures trigger and blend cleanly", () => {
  const R = probe(LIB + `
    const out = {};
    for (const g of E.HERO_GESTURES) {
      const st = E.newHeroFace();
      const i = inp({ cueGesture: g });
      const n = E.HERO_GESTURES.indexOf(g);
      let maxStep = 0, prev = 0;
      for (let t = 0; t < 1.2; t += DT) { E.stepHeroFace(st, i, DT, () => 0.5); maxStep = Math.max(maxStep, Math.abs(st.gw[n] - prev)); prev = st.gw[n]; }
      const w = E.HERO_GESTURES.map((x) => E.gestureW(st, x));
      const turn = E.headTurn(st, { x: 0, y: 0, z: 0 });
      out[g] = { gesture: st.gesture, w: st.gw[n], others: w.reduce((a, b) => a + b, 0) - E.gestureW(st, g), maxStep, knee: E.kneeBend(st), turn };
    }
    // Release: the gesture eases back out.
    const st = E.newHeroFace();
    run(st, inp({ cueGesture: "wave" }), 1.2);
    run(st, inp(), 1.2);
    out.release = E.gestureW(st, "wave");
    console.log(JSON.stringify({ out, gestures: E.HERO_GESTURES }));
  `);
  assert.deepEqual([...R.gestures], ["wave", "reach", "fists", "handsOut", "shieldFace", "cower"]);
  for (const g of R.gestures) {
    const o = R.out[g];
    assert.equal(o.gesture, g, g + " triggers");
    assert.ok(o.w > 0.97, g + " weight " + o.w);
    assert.ok(o.others < 0.03, g + " others " + o.others);
    assert.ok(o.maxStep < 0.2, g + " blends, max step " + o.maxStep);
  }
  assert.ok(R.out.handsOut.knee > 0.5 && R.out.cower.knee > 0.5, "surprised / cower bend the knees");
  assert.ok(R.out.wave.knee === 0 && R.out.reach.knee === 0);
  assert.ok(R.out.release < 0.02, "wave releases " + R.out.release);
  const rig = read("src/game/world3d/people/heroProposal.tsx");
  for (const g of R.gestures) assert.ok(rig.includes("\n  " + g + ": ["), "rig has arm targets for " + g);
});

test("NUM-57: tall-grass shield fades in and out, and yields to sword, bow, climbing, gliding and riding", () => {
  const R = probe(LIB + `
    const L = await import(ROOT + "/src/game/world3d/heroExprLive.ts");
    const live = (await import(ROOT + "/src/game/world3d/live.ts")).live;
    const st = E.newHeroFace();
    const trace = [];
    const grass = inp({ grass: 1 });
    for (let t = 0; t < 1.5; t += DT) { E.stepHeroFace(st, grass, DT, () => 0.5); trace.push(st.shield); }
    const inMax = Math.max(...trace.slice(1).map((v, k) => v - trace[k]));
    const on = { shield: st.shield, hand: E.gestureW(st, "shieldFace"), expr: st.expr, eye: st.face.eyeOpen, turn: E.headTurn(st, { x: 0, y: 0, z: 0 }) };
    const outTrace = [];
    for (let t = 0; t < 2.5; t += DT) { E.stepHeroFace(st, inp(), DT, () => 0.5); outTrace.push(st.shield); }
    const off = st.shield;
    // Yield: each busy case drops the shield quickly.
    const yields = {};
    for (const busy of ["sword", "bow", "climbing", "gliding", "riding"]) {
      const s2 = E.newHeroFace();
      run(s2, grass, 1.5);
      const before = s2.shield;
      run(s2, inp({ grass: 1, armsBusy: true }), 0.25);
      yields[busy] = { before, after: s2.shield };
    }
    // A cutscene gesture also owns the arms.
    const s3 = E.newHeroFace();
    run(s3, grass, 1.5);
    run(s3, inp({ grass: 1, cueGesture: "wave" }), 0.3);
    yields.cue = { before: 1, after: s3.shield };
    // Returns gently after the arms are free again.
    const s4 = E.newHeroFace();
    run(s4, grass, 1.5);
    run(s4, inp({ grass: 1, armsBusy: true }), 0.5);
    const gone = s4.shield;
    run(s4, grass, 0.3);
    const back = s4.shield;
    // Live inputs: busy flags from real game state.
    const busyLive = {};
    const base = () => { live.swinging = false; live.holding = "none"; live.climbing = null; live.gliding = false; live.mounted = false; live.grounded = true; };
    const o = E.newInputs();
    for (const [k, set] of Object.entries({ sword: () => (live.swinging = true), bow: () => { live.holding = "bow"; live.itemsAway = false; }, gliding: () => (live.gliding = true), riding: () => (live.mounted = true) })) {
      base(); set();
      L.readHeroExprInputs(o, DT, null);
      busyLive[k] = o.armsBusy;
    }
    base();
    L.readHeroExprInputs(o, DT, null);
    busyLive.idle = o.armsBusy;
    // Standing still in grass: no shield (only while moving through it).
    L.grassQa.force = null;
    live.groundSpeed = 0;
    L.readHeroExprInputs(o, DT, null);
    const still = o.grass;
    console.log(JSON.stringify({ inMax, on, off, outMax: Math.max(...outTrace.slice(1).map((v, k) => outTrace[k] - v)), yields, gone, back, busyLive, still }));
  `);
  assert.ok(R.on.shield > 0.95, "shield in " + R.on.shield);
  assert.ok(R.inMax < 0.12, "fades in smoothly " + R.inMax);
  assert.ok(R.on.hand > 0.95, "left hand shield weight");
  assert.ok(R.on.eye < 0.8, "slight squint " + R.on.eye);
  assert.ok(R.on.turn.x > 0.1 && Math.abs(R.on.turn.y) > 0.1, "head tips back and turns " + JSON.stringify(R.on.turn));
  assert.ok(R.off < 0.01, "shield out " + R.off);
  for (const [k, y] of Object.entries(R.yields)) {
    assert.ok(y.before > 0.9, k);
    assert.ok(y.after < 0.1, k + " yields, shield " + y.after);
  }
  assert.ok(R.gone < 0.05 && R.back > R.gone && R.back < 0.9, "returns gently " + R.gone + " -> " + R.back);
  for (const k of ["sword", "bow", "gliding", "riding"]) assert.equal(R.busyLive[k], true, k + " marks arms busy");
  assert.equal(R.busyLive.idle, false);
  assert.equal(R.still, 0);
});

test("NUM-57: setHeroCue and the old Brief-7 expression names work", () => {
  const R = probe(LIB + `
    const st = E.newHeroFace();
    E.setHeroCue("scared", "cower", 0.5);
    const i = inp();
    // The rig reads the cue through heroExprLive; emulate its countdown here.
    const feed = () => { if (E.heroCue.left > 0) E.heroCue.left -= DT; const on = E.heroCue.left > 0; i.cueExpr = on ? E.heroCue.expr : ""; i.cueGesture = on ? E.heroCue.gesture : "none"; };
    for (let t = 0; t < 0.4; t += DT) { feed(); E.stepHeroFace(st, i, DT, () => 0.5); }
    const held = { expr: st.expr, gesture: st.gesture };
    for (let t = 0; t < 1.5; t += DT) { feed(); E.stepHeroFace(st, i, DT, () => 0.5); }
    const after = { expr: st.expr, gesture: st.gesture };
    E.setHeroCue("happy", "wave", 5);
    E.clearHeroCue();
    const cleared = { ...E.heroCue };
    const old = {};
    for (const n of ["excited", "laughing", "worried", "sad", "angry", "sleepy", "curious", "happy", "hurt", "", "nonsense"]) old[n] = E.exprName(n);
    const legacy = {};
    for (const n of ["excited", "worried", "angry", "sad"]) { const s = E.newHeroFace(); run(s, inp({ scripted: n }), 1); legacy[n] = s.expr; }
    console.log(JSON.stringify({ held, after, cleared, old, legacy }));
  `);
  assert.deepEqual(R.held, { expr: "scared", gesture: "cower" });
  assert.deepEqual(R.after, { expr: "neutral", gesture: "none" });
  assert.equal(R.cleared.left, 0);
  assert.equal(R.old.excited, "happy");
  assert.equal(R.old.laughing, "happy");
  assert.equal(R.old.worried, "scared");
  assert.equal(R.old.sad, "hurt");
  assert.equal(R.old.angry, "determined");
  assert.equal(R.old.sleepy, "squint");
  assert.equal(R.old.curious, "neutral");
  assert.equal(R.old.happy, "happy");
  assert.equal(R.old.hurt, "hurt");
  assert.equal(R.old[""], "");
  assert.equal(R.old.nonsense, "");
  assert.deepEqual(R.legacy, { excited: "happy", worried: "scared", angry: "determined", sad: "hurt" });
  const cine = read("src/game/world3d/StoryCine.tsx");
  assert.match(cine, /setHeroCue\(/);
  assert.match(read("src/game/world3d/storyCines.ts"), /expr\?: .*HeroExprName/);
});

test("NUM-57: mouth morph targets match their base mesh vertex counts", () => {
  const R = probe(`
    const H = await import(ROOT + "/src/game/world3d/people/heroProposal.tsx");
    const M = H.heroMouthGeos();
    const info = (g) => ({ n: g.getAttribute("position").count, morphs: (g.morphAttributes.position || []).map((a) => a.count), finite: [...g.getAttribute("position").array, ...(g.morphAttributes.position || []).flatMap((a) => [...a.array])].every(Number.isFinite) });
    console.log(JSON.stringify({ lip: info(M.lip), open: info(M.open) }));
  `);
  assert.equal(R.lip.morphs.length, 4);
  assert.equal(R.open.morphs.length, 3);
  for (const c of R.lip.morphs) assert.equal(c, R.lip.n);
  for (const c of R.open.morphs) assert.equal(c, R.open.n);
  assert.ok(R.lip.finite && R.open.finite);
});
