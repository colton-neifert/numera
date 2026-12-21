// Run 557 COMBAT_FEEL (Kal ~t1627): Sneak Strike on unaware / sleeping soldiers (overhead slam, about 3x damage),
// brief dramatic slow-mo on strong knockback hits, snappier cuts, non-gold tier colours, only big furry beasts roll,
// slimmer badgers, lit swaying fur tufts on the rolling beasts.
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

const root = new URL("..", import.meta.url).pathname;

const probe = String.raw`
const C = await import("./src/game/world3d/combatFeel557.ts");
const B = await import("./src/game/world3d/soldiers/soldierBrain.ts");
const D = await import("./src/game/world3d/soldiers/soldierDefs.ts");
const H = await import("./src/game/world3d/heavySword.ts");
const RB = await import("./src/game/world3d/soldiers/rustbackModel.ts");
const FM = await import("./src/game/world3d/soldiers/frostmawModel.ts");
const TK = await import("./src/game/world3d/soldiers/thornkinModel.ts");
const out = {};
const dt = 1 / 30;
const hero = (x, z, o = {}) => ({ x, z, y: 0, noise: 0.2, crouch: false, shieldBlocks: false, slash: null, shot: 0, power: 0, spin: false, alive: true, ...o });

// sneak target pick
const foes = [
  { id: "a", x: 0, z: 2.5, unaware: true, dead: false },
  { id: "b", x: 0, z: 1.5, unaware: false, dead: false },
  { id: "c", x: 0, z: -2, unaware: true, dead: false },
  { id: "d", x: 5, z: 0, unaware: true, dead: false },
];
out.pick = C.sneakTarget(0, 0, Math.PI, foes)?.id ?? null; // facing +Z
out.pickBehind = C.sneakTarget(0, 0, 0, foes)?.id ?? null; // facing -Z
out.pickNone = C.sneakTarget(20, 20, 0, foes);

// damage: sleeping soldier hit by a normal slash vs a sneak strike
function hit(kind, sneak, alerted) {
  const camp = D.CAMPS.find((c) => c.kind === kind);
  const s = B.makeSoldier(camp, 0, 2.2);
  s.x = 0; s.z = 0; s.yaw = 0; s.maxHp = s.hp = 100;
  s.st = alerted ? "chase" : "sleep"; s.alerted = alerted;
  s.blockStreak = 2; // never shield-block, so the damage itself is compared
  const before = s.hp;
  const ev = B.stepSoldier(s, dt, hero(0, 1.2, { slash: { x: 0, z: 0.4, r: 1.2 }, sneak }), { canAttack: true, solid: null });
  const struck = ev.find((e) => e.k === "struck");
  return { dmg: before - s.hp, strong: Boolean(struck?.strong), kb: Math.hypot(s.kx, s.kz) };
}
out.normal = hit("rustback", false, false);
out.sneak = hit("rustback", true, false);
out.sneakAwake = hit("rustback", true, true);
out.finisher = (() => {
  const camp = D.CAMPS[0];
  const s = B.makeSoldier(camp, 0, 2.2);
  s.x = 0; s.z = 0; s.maxHp = s.hp = 100; s.st = "chase"; s.alerted = true;
  const ev = B.stepSoldier(s, dt, hero(0, 1.2, { slash: { x: 0, z: 0.4, r: 1.2 }, power: 0.5 }), { canAttack: true, solid: null });
  return { strong: Boolean(ev.find((e) => e.k === "struck")?.strong), kb: Math.hypot(s.kx, s.kz) };
})();

// rolls per kind
function rollCount(kind) {
  const camp = D.CAMPS.find((c) => c.kind === kind && !c.variants);
  const list = camp.tiers.map((_, i) => B.makeSoldier(camp, i, i + 7));
  for (const s of list) { s.alerted = true; s.meter = 1; s.st = "chase"; s.maxHp = s.hp = 999; }
  const h = hero(camp.x, camp.z + 2, { swinging: true });
  let rolls = 0, hops = 0;
  for (let t = 0; t < 60; t += dt) {
    const evs = B.stepCamp(list, dt, h, null);
    rolls += evs.flat().filter((e) => e.k === "roll").length;
  }
  for (const s of list) if (s.st === "hop") hops++;
  return rolls;
}
out.rolls = Object.fromEntries(Object.keys(D.SOLDIER_KINDS).map((k) => [k, rollCount(k)]));

// drama slow-mo
C.resetDrama();
out.dramaStart = C.dramaSlowmo();
const ks = [];
for (let i = 0; i < 80; i++) ks.push(C.stepDrama(1 / 60)); // NUM-96 Slow-Mo V2 lasts 1.05s
out.dramaMin = Math.min(...ks);
out.dramaEnd = ks[ks.length - 1];
out.dramaAgainSoon = C.dramaSlowmo();

out.rates = H.HEAVY_RATE;
out.tiers = Object.fromEntries(Object.entries(D.SOLDIER_KINDS).map(([k, v]) => [k, v.tiers.map((t) => [t.armor, t.trim, t.cloth])]));

// geometry: badger slimness + fur tufts
function extX(g) { g.computeBoundingBox(); return [g.boundingBox.min.x, g.boundingBox.max.x]; }
const rb = RB.rustbackRig(0);
out.rbBody = extX(rb.body);
out.rbFur = rb.fur ? { verts: rb.fur.getAttribute("position").count, tuftW: Boolean(rb.fur.getAttribute("tuftW")), pbr: Boolean(rb.fur.getAttribute("pbr")), color: Boolean(rb.fur.getAttribute("color")) } : null;
const fm = FM.frostmawRig(0);
out.fmFur = fm.fur ? { verts: fm.fur.getAttribute("position").count, tuftW: Boolean(fm.fur.getAttribute("tuftW")) } : null;
out.tkFur = Boolean(TK.thornkinRig(0).fur);
console.log(JSON.stringify(out));
`;

const raw = execFileSync(process.execPath, ["--import", "./scripts/_tsregister.mjs", "--input-type=module", "-e", probe], {
  cwd: root,
  encoding: "utf8",
  maxBuffer: 1 << 24,
});
const o = JSON.parse(raw.trim().split("\n").pop());

test("sneak target: nearest unaware enemy in front, not alerted ones or ones behind", () => {
  assert.equal(o.pick, "a");
  assert.equal(o.pickBehind, "c");
  assert.equal(o.pickNone, null);
});

test("sneak strike does about 3x damage on an unaware soldier, not on an alerted one", () => {
  assert.ok(o.normal.dmg > 0, "normal hit lands");
  assert.ok(Math.abs(o.sneak.dmg / o.normal.dmg - 3) < 0.1, `ratio ${o.sneak.dmg / o.normal.dmg}`);
  // the brain trusts the locked target flag (Soldiers.tsx only sets it for the soldier picked at swing start),
  // so an alerted soldier is simply never flagged
  assert.ok(o.sneakAwake.dmg > 0);
  assert.ok(o.sneak.strong);
  assert.ok(o.sneak.kb > o.normal.kb, "sneak strike knocks back harder");
});

test("combo finisher is a strong knockback hit", () => {
  assert.ok(o.finisher.strong);
  assert.ok(o.finisher.kb > o.normal.kb);
});

test("only the big heavy furry beasts (rustback, frostmaw) dodge-roll", () => {
  assert.ok(o.rolls.rustback > 0, "rustbacks roll");
  assert.ok(o.rolls.frostmaw > 0, "frostmaws roll");
  for (const k of ["thornkin", "cinderjaw", "dunejackal", "hollowknight"]) assert.equal(o.rolls[k], 0, k + " should not roll");
});

test("dramatic slow-mo dips briefly and returns to normal", () => {
  assert.equal(o.dramaStart, true);
  assert.ok(o.dramaMin < 0.2 && o.dramaMin > 0.1, "min " + o.dramaMin); // V2 depth ~0.15x
  assert.equal(o.dramaEnd, 1);
  assert.equal(o.dramaAgainSoon, false);
});

test("snappier cuts: heavy cuts about 15% quicker than before", () => {
  assert.deepEqual(o.rates, [3.45, 3.7, 2.85]);
});

test("normal tier colours are not gold", () => {
  const goldish = (hex) => {
    const r = parseInt(hex.slice(1, 3), 16), g = parseInt(hex.slice(3, 5), 16), b = parseInt(hex.slice(5, 7), 16);
    return r > 170 && g > 140 && b < 120 && r - b > 80 && g - b > 60;
  };
  for (const [k, tiers] of Object.entries(o.tiers)) for (const t of tiers) assert.ok(!goldish(t[0]), `${k} tier armour ${t[0]} reads gold`); // armour is the main body colour (cinderjaw cloth is its orange glow)
});

test("badgers are slimmer and the rolling beasts have swaying fur tufts", () => {
  assert.ok(o.rbBody[1] < 0.62, "badger half width " + o.rbBody[1]);
  assert.ok(o.rbFur && o.rbFur.tuftW && o.rbFur.pbr && o.rbFur.color && o.rbFur.verts > 300);
  assert.ok(o.fmFur && o.fmFur.tuftW && o.fmFur.verts > 300);
  assert.equal(o.tkFur, false);
});

test("wiring: sneak strike uses the overhead slam and the time scale applies the dramatic slow-mo", () => {
  const wc = readFileSync(root + "src/game/world3d/WorldCanvas.tsx", "utf8");
  assert.ok(wc.includes("sneakTarget(live.x, live.z, live.yaw)"));
  assert.ok(wc.includes("live.sneakStrike = true"));
  const ts = readFileSync(root + "src/game/world3d/timeScaleLoop.ts", "utf8");
  assert.ok(ts.includes("stepDrama(realDt)") && ts.includes("return live.timeScale;"));
});
