// NUM-96 Slow-Mo V2 (Kal, Dec 18):
// 1. Brief, gentle slow-mo (0.45x) only on a boss's final blow, with clean recovery and cooldown
// 2. Subtle cinematic blur tied to the slow-mo depth, reset to 0 when it ends or on pause
// 3. Big hits: high air-launch -> fall -> ground tumble/roll -> get back up -> chase
// 4. Small per-hit variation of launch / arc / tumble / get-up, deterministic from the soldier's seed
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

const root = new URL("..", import.meta.url).pathname;

const probe = String.raw`
const C = await import("./src/game/world3d/combatFeel557.ts");
const B = await import("./src/game/world3d/soldiers/soldierBrain.ts");
const D = await import("./src/game/world3d/soldiers/soldierDefs.ts");
const L = (await import("./src/game/world3d/live.ts")).live;
const out = {};
const hero = (x, z, o = {}) => ({
  x, z, y: 0, noise: 0.4, crouch: false, shieldBlocks: false, slash: null, shot: 0, power: 0, spin: false, alive: true, ...o,
});
function lone(kind, tier = 0, st = "chase", seed = 1.3) {
  const c = D.CAMPS.find((x) => x.kind === kind);
  const s = B.makeSoldier({ ...c, tiers: [tier], sleeper: -1 }, 0, seed);
  s.x = 0; s.z = 0; s.yaw = 0; s.seatX = 0; s.seatZ = 0; s.campX = 0; s.campZ = 0;
  s.st = st;
  s.alerted = st === "chase";
  return s;
}

// 1. super-slow curve + mid-swing + recovery
{
  L.paused = false;
  C.resetDrama();
  C.dramaSlowmo(false);
  out.ordinary = { active: C.dramaActive(), k: C.stepDrama(1 / 60), blur: C.dramaBlurU() };
  const started = C.dramaSlowmo(true);
  const again = C.dramaSlowmo(true);
  const ks = [];
  const blur = [];
  let swingSlow = 0, swingNormal = 0;
  for (let i = 0; i < 90; i++) {
    const k = C.stepDrama(1 / 60);
    ks.push(k);
    blur.push(C.dramaBlurU());
    if ((i + 1) / 60 <= C.DRAMA_S + 1e-9) {
      // measure only across the slow-mo window itself (0.35s), not the normal-speed tail
      swingSlow += (1 / 60) * k * 4.8;
      swingNormal += (1 / 60) * 4.8;
    }
  }
  const min = Math.min(...ks);
  const end = ks[ks.length - 1];
  let maxJump = 0;
  for (let i = 1; i < ks.length; i++) maxJump = Math.max(maxJump, Math.abs(ks[i] - ks[i - 1]));
  for (let i = 90; i < 100; i++) C.stepDrama(1 / 60);
  // 100 frames = 1.67 s: still inside the cooldown after the 0.35 s effect.
  const duringCd = C.dramaSlowmo(true);
  for (let i = 0; i < 120; i++) C.stepDrama(1 / 60);
  const afterCd = C.dramaSlowmo(true);
  C.stepDrama(0.1);
  L.paused = true;
  const pausedK = C.stepDrama(1 / 60);
  const pausedBlur = C.dramaBlurU();
  L.paused = false;
  C.resetDrama();
  out.curve = { started, again, min, end, maxJump, duringCd, afterCd, pausedK, pausedBlur, swingSlow, swingNormal, scale: C.DRAMA_SCALE, secs: C.DRAMA_S, blurPeak: Math.max(...blur), blurEnd: blur[blur.length - 1], blurMax: C.DRAMA_BLUR_MAX, ks };
}

function bigHit(seed, sneak = false) {
  const s = lone("rustback", 2, "chase", seed);
  s.hp = 999; s.maxHp = 999;
  const h = sneak ? hero(0, -1.5, { slash: { x: 0, z: 0, r: 2.5 }, power: 0, sneak: true }) : hero(0, -1.5, { slash: { x: 0, z: 0, r: 2.5 }, power: 0.6 });
  B.stepSoldier(s, 1 / 30, h, { canAttack: true, solid: null });
  const rec = { ky0: s.ky, phase0: s.kbPhase, tumbleS: s.kbTumbleS, getupS: s.kbGetupS, spinRate: s.kbSpinRate, dx: s.kbDx, dz: s.kbDz, kb: Math.hypot(s.kx, s.kz) };
  const phases = [s.kbPhase];
  let maxY = 0, maxSpin = 0, landed = false, finite = true, tumbleDist = 0, lx = s.x, lz = s.z;
  let backToChase = -1;
  for (let i = 0; i < 240; i++) {
    const ev = B.stepSoldier(s, 1 / 30, hero(0, -6), { canAttack: true, solid: null });
    if (ev.some((e) => e.k === "tumbleLand")) landed = true;
    if (phases[phases.length - 1] !== s.kbPhase) phases.push(s.kbPhase);
    if (s.kbPhase === 2) tumbleDist += Math.hypot(s.x - lx, s.z - lz);
    lx = s.x; lz = s.z;
    maxY = Math.max(maxY, s.knockY);
    maxSpin = Math.max(maxSpin, Math.abs(s.kbSpin));
    for (const v of [s.x, s.z, s.kx, s.kz, s.ky, s.knockY, s.kbSpin]) if (!Number.isFinite(v)) finite = false;
    if (s.knockY < -1e-9) finite = false;
    if (backToChase < 0 && phases.includes(3) && s.kbPhase === 0 && s.st === "chase") backToChase = i;
  }
  return { ...rec, phases, maxY, maxSpin, landed, finite, tumbleDist, backToChase, endPhase: s.kbPhase, endSt: s.st, endY: s.knockY };
}
{
  out.cycle = bigHit(1.3);
  const runs = [];
  for (let i = 0; i < 14; i++) runs.push(bigHit(0.37 + i * 0.71, i % 3 === 0));
  out.runs = runs.map((r) => ({ ky0: r.ky0, tumbleS: r.tumbleS, getupS: r.getupS, spinRate: r.spinRate, dx: r.dx, kb: r.kb, maxY: r.maxY, phases: r.phases.join(","), endPhase: r.endPhase, finite: r.finite, backToChase: r.backToChase }));
  const a = bigHit(2.2), b = bigHit(2.2);
  out.deterministic = JSON.stringify(a) === JSON.stringify(b);
  const s = lone("rustback", 2, "chase", 4.1);
  s.hp = 999;
  B.stepSoldier(s, 1 / 30, hero(0, -1.5, { slash: { x: 0, z: 0, r: 2.5 }, power: 0.6 }), { canAttack: true, solid: null });
  const water = () => ({ x: NaN, z: NaN });
  let ok = true;
  for (let i = 0; i < 240; i++) { B.stepSoldier(s, 1 / 30, hero(0, -6), { canAttack: true, solid: water }); if (![s.x, s.z, s.knockY].every(Number.isFinite)) ok = false; }
  out.water = { ok, endPhase: s.kbPhase, endSt: s.st };
  const d = lone("rustback", 0, "chase", 2.5);
  d.hp = 0.5;
  B.stepSoldier(d, 1 / 30, hero(0, -1.5, { slash: { x: 0, z: 0, r: 2.5 }, power: 0.6 }), { canAttack: true, solid: null });
  for (let i = 0; i < 30; i++) B.stepSoldier(d, 1 / 30, hero(0, -6), { canAttack: true, solid: null });
  out.dead = { dead: B.isDead(d), phase: d.kbPhase };
}
console.log(JSON.stringify(out));
`;

const raw = execFileSync(process.execPath, ["--import", "./scripts/_tsregister.mjs", "--input-type=module", "-e", probe], { cwd: root, encoding: "utf8", maxBuffer: 1 << 24 });
const o = JSON.parse(raw.trim().split("\n").pop());

test("Boss slow-mo: brief 0.45x curve, smooth recovery to 1.0, cooldown, pause reset", () => {
  const c = o.curve;
  assert.deepEqual(o.ordinary, { active: false, k: 1, blur: 0 });
  assert.equal(c.started, true);
  assert.equal(c.again, false, "no restart while running");
  assert.ok(c.min >= 0.45 && c.min < 0.6, "min scale " + c.min);
  assert.equal(c.end, 1);
  assert.ok(c.maxJump < 0.2, "smooth curve, max jump " + c.maxJump);
  assert.ok(c.ks.filter((k) => k < 1).length <= 21, "ends within about 0.35 real seconds");
  assert.ok(c.ks.slice(21).every((k) => k === 1), "normal speed afterwards");
  assert.ok(c.swingSlow < c.swingNormal && c.swingSlow > c.swingNormal * 0.45, "gentle slow-mo");
  assert.equal(c.duringCd, false, "cooldown blocks strobing");
  assert.equal(c.afterCd, true, "cooldown ends");
  assert.equal(c.pausedK, 1);
  assert.equal(c.pausedBlur, 0);
});

test("Slow-Mo V2: subtle cinematic blur follows slow-mo depth and resets to 0", () => {
  const c = o.curve;
  assert.ok(c.blurPeak > 0 && c.blurPeak <= c.blurMax && c.blurMax <= 0.3, "blur peak " + c.blurPeak);
  assert.equal(c.blurEnd, 0);
  const fx = readFileSync(root + "src/game/components/SlowmoFx.tsx", "utf8");
  assert.match(fx, /drama-blur-fx/);
  assert.match(fx, /live\.dramaBlur/);
  assert.doesNotMatch(fx, /backdrop-?filter/i);
  const loop = readFileSync(root + "src/game/world3d/timeScaleLoop.ts", "utf8");
  assert.match(loop, /live\.dramaBlur = dramaBlurU\(\)/);
});

test("Slow-Mo V2: big hit launches high, falls, tumbles on the ground, gets up, then chases again", () => {
  const c = o.cycle;
  assert.equal(c.phase0, 1);
  assert.ok(c.maxY > 1.2, "launched noticeably high: " + c.maxY);
  assert.deepEqual(c.phases, [1, 2, 3, 0]);
  assert.equal(c.landed, true, "landing dust event");
  assert.ok(c.maxSpin > Math.PI, "visible tumble spin " + c.maxSpin);
  assert.ok(c.tumbleDist > 0.2, "rolls along the ground " + c.tumbleDist);
  assert.ok(c.backToChase > 0, "gets back up and returns to chase");
  assert.equal(c.endPhase, 0);
  assert.equal(c.endY, 0);
  assert.equal(c.finite, true);
  const pose = readFileSync(root + "src/game/world3d/soldiers/Soldiers.tsx", "utf8");
  assert.match(pose, /s\.kbPhase && topple === 0/);
});

test("Slow-Mo V2: per-hit variation stays in bounds, differs between hits, deterministic per seed; water / death safe", () => {
  const rs = o.runs;
  for (const r of rs) {
    assert.ok(r.tumbleS >= 0.45 - 1e-9 && r.tumbleS <= 0.8 + 1e-9, "tumble " + r.tumbleS);
    assert.ok(r.getupS >= 0.38 - 1e-9 && r.getupS <= 0.58 + 1e-9, "getup " + r.getupS);
    assert.ok(r.spinRate >= 8 - 1e-9 && r.spinRate <= 13 + 1e-9, "spin " + r.spinRate);
    assert.ok(r.ky0 >= 6.3 - 1e-9 && r.ky0 <= 8.0 + 1e-9, "launch " + r.ky0);
    assert.ok(Math.abs(r.dx) <= Math.sin(0.28) + 1e-6, "arc angle " + r.dx);
    assert.equal(r.phases, "1,2,3,0");
    assert.equal(r.endPhase, 0);
    assert.equal(r.finite, true);
    assert.ok(r.backToChase > 0);
  }
  assert.ok(new Set(rs.map((r) => r.ky0.toFixed(3))).size >= 5, "launch heights vary");
  assert.ok(new Set(rs.map((r) => r.tumbleS.toFixed(3))).size >= 5, "tumble durations vary");
  assert.ok(new Set(rs.map((r) => r.dx.toFixed(3))).size >= 5, "arc angles vary");
  assert.equal(o.deterministic, true);
  assert.equal(o.water.ok, true);
  assert.equal(o.water.endPhase, 0, "never stuck down against water");
  assert.equal(o.dead.dead, true);
  assert.equal(o.dead.phase, 0);
});
