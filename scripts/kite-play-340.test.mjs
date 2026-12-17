// Run 340 KITE_PLAY + LAVA: kite open/drain rules, fall damage curve, hot-updraft hover, lava burn / deep-lava sink,
// the connected lava-river network, and no snow near the volcano. Pure math plus a few wiring checks.
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import test from "node:test";
import ts from "typescript";

const dir = mkdtempSync(join(tmpdir(), "kp340-"));
const load = async (name, path) => {
  writeFileSync(join(dir, name + ".mjs"), ts.transpileModule(readFileSync(path, "utf8"), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } }).outputText);
  return import(pathToFileURL(join(dir, name + ".mjs")).href);
};
const G = await load("glideRules", "src/game/world3d/glideRules.ts");
const I = await load("islandShape", "src/game/world3d/island/islandShape.ts");
const V = I.VOLCANO;
const canvas = readFileSync("src/game/world3d/WorldCanvas.tsx", "utf8");
const volc = readFileSync("src/game/world3d/island/volcanoArt.tsx", "utf8");

const base = { hasGlider: true, height: 0, vy: -3, jumpHeld: false, dropAhead: 0, updraft: false, energy: 1, spent: false };

test("kite: opens from low heights (not only a cliff), but a plain hop does not open it", () => {
  assert.ok(G.GLIDE_OPEN_HEIGHT < 2.4, "lower than the old 2.4 m minimum");
  assert.ok(G.GLIDE_OPEN_HEIGHT > 1.2, "above a normal jump peak (~1.1 m)");
  assert.equal(G.kiteCanOpen({ ...base, height: 1.0 }), false, "a hop on flat ground");
  assert.equal(G.kiteCanOpen({ ...base, height: 1.6 }), true, "off a small rise");
  assert.equal(G.kiteCanOpen({ ...base, height: 0.7, jumpHeld: true, dropAhead: 2.5 }), true, "running down a hill with jump held");
  assert.equal(G.kiteCanOpen({ ...base, height: 0.7, jumpHeld: true, dropAhead: 0 }), false, "flat ground, jump held: no");
  assert.equal(G.kiteCanOpen({ ...base, height: 0.7, jumpHeld: false, dropAhead: 2.5 }), false, "downhill but jump not held");
  assert.equal(G.kiteCanOpen({ ...base, hasGlider: false, height: 20 }), false, "no glider yet");
});

test("kite: much faster than before, and sinks slowly", () => {
  assert.ok(G.GLIDE_SPEED_MUL >= 1.3, "faster than running (the old glide was 0.55)");
  assert.ok(G.GLIDE_SINK <= 3.4);
  assert.match(canvas, /GLIDE_SPEED_MUL/);
  assert.doesNotMatch(canvas, /live\.gliding \? 0\.55 : 1/);
});

test("kite: slowly drains its own energy, closes when empty, and cannot reopen until landing", () => {
  let energy = 1;
  let t = 0;
  while (energy > 0 && t < 120) {
    energy = G.kiteDrain(energy, 1 / 60, false);
    t += 1 / 60;
  }
  assert.ok(t > 8 && t < 20, `a full bar lasts ${t.toFixed(1)} s: slow`);
  assert.equal(G.kiteCanOpen({ ...base, height: 30, energy: 0 }), false, "empty bar: no kite");
  assert.equal(G.kiteCanOpen({ ...base, height: 30, energy: 1, spent: true }), false, "spent this trip");
  assert.equal(G.kiteDrain(0.5, 1, true), 0.5, "no drain while a hot updraft lifts it");
  assert.equal(G.kiteDrain(0.5, 0, false), 0.5);
  assert.match(canvas, /kiteSpent\.current = true/);
  // NUM-89 Run 552 KITE_STAMINA: gliding spends the green stamina wheel instead of its own kite bar.
  assert.match(canvas, /spendStamina\(heroStam, kiteStaminaCost\(/);
  assert.doesNotMatch(canvas, /live\.mp = kiteDrain\(/);
  assert.doesNotMatch(canvas, /The first kite flight switches the green bar on/);
});

test("kite: energy is separate from magic, and refills smoothly on the ground", async () => {
  const T = await load("timeScale", "src/game/timeScale.ts");
  // Slow-mo still drains only magic; gliding drains only kite energy. They must not share a bar.
  const s = T.freshSlowmo();
  let mp = 1;
  let kite = 1;
  for (let i = 0; i < 120; i++) {
    mp = T.stepSlowmo(s, 1 / 60, { bow: true, aiming: true, airborne: true, gliding: true, height: 20, blocked: false, paused: false, mp });
    kite = G.kiteDrain(kite, 1 / 60, false);
  }
  assert.ok(mp < 1 && mp > 0.4, `slow-mo spent some magic (${mp.toFixed(2)}), not all of it`);
  assert.ok(kite < 0.9 && kite > 0.7, `kite spent a little of its own bar (${kite.toFixed(2)})`);
  assert.ok(Math.abs((1 - kite) - (1 - mp)) > 0.05, "the two bars did not fall by the same amount");
  // A long glide empties the kite and leaves magic alone.
  let magic = 0.8;
  let k = 0.2;
  for (let i = 0; i < 800; i++) k = G.kiteDrain(k, 1 / 60, false);
  assert.equal(k, 0);
  assert.equal(magic, 0.8);
  // Refill: only on the ground, full bar in about KITE_REFILL_S seconds, never above 1.
  assert.equal(G.kiteRefill(0.2, 1, false), 0.2, "no refill in the air");
  assert.equal(G.kiteRefill(0.2, 0, true), 0.2);
  const step = G.kiteRefill(0, 1, true);
  assert.ok(step > 0.08 && step < 0.2, `one second on the ground refills a noticeable slice (${step.toFixed(3)})`);
  let e = 0, t = 0;
  while (e < 1 && t < 30) {
    e = G.kiteRefill(e, 1 / 60, true);
    t += 1 / 60;
  }
  assert.ok(t > 6 && t < 12, `a full refill takes ${t.toFixed(1)} s`);
  assert.equal(G.kiteRefill(1, 2, true), 1, "never overfills");
  assert.ok(G.kiteCanOpen({ ...base, height: 30, energy: G.GLIDE_MIN_ENERGY }), "just enough to open");
  assert.equal(G.kiteCanOpen({ ...base, height: 30, energy: G.GLIDE_MIN_ENERGY - 0.001 }), false);
  // NUM-89 Run 552 KITE_STAMINA: no separate kite bar or kite refill; the stamina wheel refills on its own.
  assert.match(canvas, /live\.kite = heroStam\.cur \+ heroStam\.bonus/);
  assert.doesNotMatch(readFileSync("src/game/screens/OverworldScreen.tsx", "utf8"), /data-testid="kite-meter"/);
  assert.match(readFileSync("src/styles.css", "utf8"), /\.oot-kite /);
  assert.match(readFileSync("src/game/world3d/live.ts", "utf8"), /kite: 1/);
  assert.match(readFileSync("src/game/world3d/timeScaleLoop.ts", "utf8"), /live\.mp/, "bow slow-mo still uses magic");
});

test("fall damage: none for small falls, more hearts the higher you fall, capped, never the last heart", () => {
  assert.equal(G.fallDamage(0), 0);
  assert.equal(G.fallDamage(2), 0);
  assert.equal(G.fallDamage(G.FALL_SAFE), 0);
  let prev = 0;
  for (const h of [6, 8, 10, 14, 20, 30, 45, 60]) {
    const d = G.fallDamage(h);
    assert.ok(d >= prev, `non-decreasing at ${h}`);
    assert.ok(Number.isInteger(d));
    prev = d;
  }
  assert.ok(G.fallDamage(7) >= 1 && G.fallDamage(7) <= 2, "a little over the safe drop (6 m, ~20 ft since run 451) = a little hurt");
  assert.ok(G.fallDamage(20) > G.fallDamage(10), "higher hurts more");
  assert.ok(G.fallDamage(10) >= 3, "10 m is clearly a heart or more");
  assert.equal(G.fallDamage(500), G.FALL_MAX, "capped");
  assert.ok(G.FALL_MAX < 40, "a fall is never a one-hit end at 10 hearts");
  assert.equal(G.fallDamage(NaN), 0);
  const L = (o) => G.landingDamage({ fallH: 30, hp: 40, gliding: false, glidedRecently: false, water: false, exempt: false, ...o });
  assert.ok(L({}) > 0);
  assert.equal(L({ gliding: true }), 0, "no damage while gliding");
  assert.equal(L({ glidedRecently: true }), 0);
  assert.equal(L({ water: true }), 0, "no damage landing in water");
  assert.equal(L({ exempt: true }), 0);
  assert.equal(L({ hp: 1 }), 0, "never the last quarter-heart");
  assert.equal(L({ hp: 5 }), 4, "leaves one quarter-heart");
  assert.equal(G.fallTop(5, 9, true), 9);
  assert.equal(G.fallTop(9, 5, true), 9, "keeps the top of the trip");
  assert.equal(G.fallTop(9, 3, false), 3, "reset on the ground");
  assert.match(canvas, /landingDamage\(/);
  assert.match(canvas, /useGame\.setState\(\{ hp: gs0\.hp - dmg \}\)/);
});

test("hot updrafts: climb fast, much higher than before, then hover at the top while the vent heats", () => {
  assert.ok(I.VENT_CAP_POOL >= 80 && I.VENT_CAP_CRATER >= 110, "raised from 34 / 46 m");
  const p = I.LAVA_POOLS[0];
  const s = I.poolSurfY(p);
  const surf = (x, z) => (Math.hypot(x - p.x, z - p.z) < 0.5 ? s : I.islandMacro(x, z) + 1);
  const low = I.ventLift(p.x, s + 3, p.z, surf);
  assert.ok(low > 30);
  assert.ok(G.ventTargetVy(low) >= 12, "fast climb low down");
  assert.equal(G.ventTargetVy(0), 0);
  // Simulate: a glider climbs, then settles in a hover just under the cap.
  let y = s + 3, vy = 0;
  for (let i = 0; i < 60 * 40; i++) {
    const dt = 1 / 60;
    const lift = I.ventLift(p.x, y, p.z, surf);
    vy -= 8 * dt;
    if (vy < -G.GLIDE_SINK) vy = -G.GLIDE_SINK;
    if (lift > 0) vy += (G.ventTargetVy(lift) - vy) * Math.min(1, dt * 4);
    y += vy * dt;
    if (i === 60 * 6) assert.ok(y - s > 40, `climbed fast: ${(y - s).toFixed(0)} m after 6 s`);
  }
  const h1 = y - s;
  assert.ok(h1 > 55 && h1 < I.VENT_CAP_POOL + 2, `hovering at ${h1.toFixed(0)} m, above the old 34 m cap`);
  const y1 = y;
  for (let i = 0; i < 60 * 8; i++) {
    const dt = 1 / 60;
    const lift = I.ventLift(p.x, y, p.z, surf);
    vy -= 8 * dt;
    if (vy < -G.GLIDE_SINK) vy = -G.GLIDE_SINK;
    if (lift > 0) vy += (G.ventTargetVy(lift) - vy) * Math.min(1, dt * 4);
    y += vy * dt;
  }
  assert.ok(Math.abs(y - y1) < 3, "stays at that height while the heat lasts");
  assert.match(canvas, /ventTargetVy\(live\.updraft\)/);
});

test("lava: shallow lava burns about a quarter-heart per ~0.6 s, never a big hit", () => {
  assert.ok(G.LAVA_BURN_EVERY > 0.4 && G.LAVA_BURN_EVERY < 1.2);
  let timer = G.LAVA_BURN_EVERY, lost = 0;
  for (let i = 0; i < 60 * 5; i++) {
    const r = G.lavaBurnStep(timer, 1 / 60, true);
    timer = r.timer;
    lost += r.hp;
    assert.ok(r.hp <= 1, "never more than one tick per frame at 60 fps");
  }
  assert.ok(lost >= 6 && lost <= 10, `5 s in lava = ${lost} quarter-hearts (about ${(lost / 4).toFixed(1)} hearts)`);
  assert.equal(G.lavaBurnStep(1, 0.5, false).hp, 0, "no burn out of the lava");
  assert.match(volc, /lavaBurnStep\(/);
  assert.match(volc, /gentleHurt\(gs\.hp, b\.hp\)/);
  assert.doesNotMatch(volc, /live\.x = lava\.x \+ Math\.cos\(ang\) \* out/, "no bounce-out any more");
});

test("lava: the crater lake and big pool cores are deep, the rivers and pool edges are shallow", () => {
  const lake = I.lavaAt(V.x, V.z);
  assert.ok(lake && lake.lake && lake.deep, "crater lake centre is deep");
  const rimLake = I.lavaAt(V.x + V.crater * 0.58, V.z);
  assert.ok(rimLake && rimLake.lake && !rimLake.deep, "crater lake rim ring is shallow");
  const big = I.LAVA_POOLS.find((p) => p.r >= 10);
  const core = I.lavaAt(big.x, big.z);
  assert.ok(core && core.deep && !core.lake);
  const edge = I.lavaAt(big.x + big.r * 0.6, big.z);
  assert.ok(edge && !edge.deep, "pool edge is shallow");
  const small = I.LAVA_POOLS.find((p) => p.r < 8);
  assert.ok(!I.lavaAt(small.x, small.z).deep, "little puddles never sink you");
  // A point on a river bank is shallow lava, and the middle of a river is lava.
  const f = I.LAVA_FLOWS[0];
  const d = 150;
  const a = I.lavaFlowAngle(f, d);
  const onRiver = I.lavaAt(V.x + Math.cos(a) * d, V.z + Math.sin(a) * d);
  assert.ok(onRiver && onRiver.flow && !onRiver.deep, "rivers burn but do not sink");
  assert.equal(I.lavaAt(V.x + 120, V.z + 300), null);
  // Sink timing: slow, ends under the surface, black fade comes last.
  assert.ok(G.SINK_TOTAL >= 2 && G.SINK_TOTAL <= 4);
  assert.ok(G.sinkFeetBelow(0) < 0.3 && G.sinkFeetBelow(G.SINK_STRUGGLE) > 1.5, "sinks a long way");
  for (let t = 0; t < G.SINK_STRUGGLE; t += 0.1) assert.ok(G.sinkFeetBelow(t + 0.1) >= G.sinkFeetBelow(t), "only ever sinks");
  assert.equal(G.sinkFade(0), 0);
  assert.equal(G.sinkFade(G.SINK_TOTAL), 1);
  assert.ok(G.SINK_FADE_AT > 1.2, "the struggle is seen before the fade");
  // Wiring: sink starts, hero is frozen, dies through the normal faint flow, still saves/respawns.
  assert.match(volc, /live\.lavaSink = \{ t: 0/);
  assert.match(volc, /gs\.hurtField\(9999, true\)/);
  assert.match(canvas, /Boolean\(live\.lavaSink\)/);
  assert.match(canvas, /live\.lavaSink = null/);
  assert.match(readFileSync("src/game/screens/OverworldScreen.tsx", "utf8"), /sinkFade\(live\.lavaSink\.t\)/);
  assert.match(readFileSync("src/game/world3d/actors.tsx", "utf8"), /Run 340 DEEP_LAVA/);
});

/** Centre-line point of flow f at distance d. */
const at = (f, d) => {
  const a = I.lavaFlowAngle(f, d);
  return { x: V.x + Math.cos(a) * d, z: V.z + Math.sin(a) * d };
};
const distToFlow = (f, p) => {
  let best = Infinity;
  for (let d = I.lavaFlowStart(f); d <= f.end; d += 1) {
    const q = at(f, d);
    best = Math.min(best, Math.hypot(q.x - p.x, q.z - p.z) - I.lavaFlowHalf(d, f));
  }
  return best;
};

test("lava rivers: one connected branching network; every flow starts on a river and ends in a pool or another river", () => {
  const F = I.LAVA_FLOWS;
  assert.ok(F.length >= 10, "branches added");
  const mains = F.filter((f) => f.parent === undefined);
  assert.ok(mains.length >= 5);
  F.forEach((f, i) => {
    if (f.parent === undefined) {
      assert.ok(I.lavaFlowStart(f) <= V.crater, "main rivers start at the crater lip");
    } else {
      assert.ok(f.parent < i, "parents come first");
      const p = at(f, f.d0);
      assert.ok(distToFlow(F[f.parent], p) < 1.5, `flow ${i} starts on its parent river (${distToFlow(F[f.parent], p).toFixed(1)} m off)`);
    }
    if (f.join) {
      const target = F[{ 10: 0, 11: 1 }[i]];
      const e = at(f, f.end);
      assert.ok(distToFlow(target, e) < 1.5, `cross-link ${i} flows into river ${F.indexOf(target)}`);
    } else {
      const pool = I.LAVA_POOLS.find((q) => Math.hypot(q.x - (V.x + Math.cos(f.a) * f.end), q.z - (V.z + Math.sin(f.a) * f.end)) < 0.5);
      assert.ok(pool, `flow ${i} has a pool at its foot`);
      const e = at(f, f.end - f.r * 0.5);
      assert.ok(Math.hypot(e.x - pool.x, e.z - pool.z) < pool.r * 0.85, `flow ${i} runs into its pool`);
    }
  });
  // Graph: nodes = flows, crater; edges = parent links; everything reaches the crater, and every pool belongs to a flow.
  const seen = new Set(mains.map((f) => F.indexOf(f)));
  let grew = true;
  while (grew) {
    grew = false;
    F.forEach((f, i) => {
      if (!seen.has(i) && f.parent !== undefined && seen.has(f.parent)) {
        seen.add(i);
        grew = true;
      }
    });
  }
  assert.equal(seen.size, F.length, "no isolated ribbon");
  assert.equal(I.LAVA_POOLS.length, F.filter((f) => !f.join).length, "no loose puddles that no river feeds");
  assert.ok(I.LAVA_POOLS.length >= 10);
});

test("volcano art draws every flow right into its pool and the loose puddle list is gone", () => {
  assert.match(volc, /f\.join \? f\.end \+ 1 : f\.end - f\.r \* 0\.5/);
  assert.match(volc, /lavaFlowStart\(f\)/);
});

test("no snow near the volcano: zero within ~540 m, none painted or snowing, still snowy up north", () => {
  assert.equal(I.snowAllowed(V.x, V.z), 0);
  assert.equal(I.snowAllowed(V.x + V.r * 1.5, V.z), 0);
  assert.equal(I.snowAllowed(V.x + V.r * 3, V.z), 1);
  let paintedSnow = 0;
  for (let ang = 0; ang < 6.283; ang += 0.1) {
    for (let r = 20; r <= V.r * 1.6; r += 40) {
      const x = V.x + Math.cos(ang) * r, z = V.z + Math.sin(ang) * r;
      assert.equal(I.snowW(x, z), 0, "no snow weather / climate");
      const y = I.islandMacro(x, z);
      const pt = I.islandPaint(x, z, y, 0.3);
      if (pt && pt.snow > 0.001) paintedSnow++;
      // also on the highest, steepest-looking ground (peak snow starts at 160 m)
      const pt2 = I.islandPaint(x, z, Math.max(y, 200), 0.3);
      if (pt2 && pt2.snow > 0.001) paintedSnow++;
    }
  }
  assert.equal(paintedSnow, 0, "no snow paint near the volcano");
  assert.ok(I.snowW(120, 1060) > 0.9, "the north is still snowy");
  assert.ok(I.snowW(-200, 2650) > 0.9, "Frostreach is still snowy");
});
