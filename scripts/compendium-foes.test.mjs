// Run 177 COMPENDIUM (pure): every batch foe walks idle -> move -> windup -> attack -> recover, can be hit and
// defeated, follows its OoT-like weakness, and the drop tables only give real drop kinds.
import { test } from "node:test";
import assert from "node:assert/strict";
import ts from "typescript";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
const dir = mkdtempSync(join(tmpdir(), "cfoe-"));
const out = (f) => ts.transpileModule(readFileSync(f, "utf8"), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } }).outputText.replace(/from "\.\/(\w+)"/g, 'from "./$1.mjs"');
writeFileSync(join(dir, "foeDefs.mjs"), out("src/game/world3d/compendium/foeDefs.ts"));
writeFileSync(join(dir, "foeBrain.mjs"), out("src/game/world3d/compendium/foeBrain.ts"));
const { SPECIES, SPAWNS } = await import(pathToFileURL(join(dir, "foeDefs.mjs")).href);
const { makeFoe, stepFoe, rollDrop } = await import(pathToFileURL(join(dir, "foeBrain.mjs")).href);
const dt = 1 / 30;
const hero = (x, z, extra = {}) => ({ x, z, y: 0, shieldBlocks: false, slash: null, shot: false, power: 0, ...extra });
function run(f, secs, h, fn) {
  const seen = new Set(); const evs = [];
  for (let t = 0; t < secs; t += dt) { const H = typeof h === "function" ? h(t, f) : h; const e = stepFoe(f, dt, H, null); seen.add(f.st); evs.push(...e); if (fn) fn(f, t); }
  return { seen, evs };
}
const NINTENDO = /cucco|lizalfos|keese|bokoblin|moblin|stalfos|darknut|like ?like|wallmaster|dodongo|deku|poe\b|skulltula|wizzrobe|redead|gibdo|iron knuckle|wolfos|tektite|armos|chuchu|peahat|zora|bombchu|moosh|talus/i;

test("names are original (no Nintendo names in game text)", () => {
  for (const s of Object.values(SPECIES)) { assert.ok(!NINTENDO.test(s.name), s.name); assert.ok(!NINTENDO.test(s.tip), s.tip); }
});

test("every species attacks a hero standing in reach, then recovers", () => {
  for (const sp of Object.keys(SPECIES)) {
    const f = makeFoe("t", sp, 0, 0, 2.3);
    const d = SPECIES[sp].ai === "charger" ? 8 : SPECIES[sp].ai === "biter" ? 3 : SPECIES[sp].ai === "archer" ? 8 : 4;
    const { seen, evs } = run(f, 8, (t, f) => hero(f.ai === "charger" ? 8 : 0, d));
    for (const s of ["windup", "attack", "recover"]) assert.ok(seen.has(s) || (s === "recover" && seen.has("stun")), `${sp} ${s} ${[...seen]}`);
    assert.ok(evs.some((e) => e.k === "attack"), `${sp} attack event`);
  }
});

test("calm foes idle and wander near home when nobody is around", () => {
  for (const sp of Object.keys(SPECIES)) {
    const f = makeFoe("t", sp, 5, 5, 1.1);
    const { seen } = run(f, 30, null);
    assert.ok(seen.has("idle"), sp);
    assert.ok(Math.hypot(f.x - 5, f.z - 5) < 10, `${sp} stays home`);
  }
});

test("sword hits defeat every species (and a defeat ends in gone)", () => {
  for (const sp of Object.keys(SPECIES)) {
    const f = makeFoe("t", sp, 0, 0, 3.1);
    let defeated = false;
    for (let t = 0; t < 40 && f.st !== "gone"; t += dt) {
      // stand behind it, swing whenever it is low / open
      const bx = f.x - Math.sin(f.yaw) * 1.2, bz = f.z - Math.cos(f.yaw) * 1.2;
      const open = f.st === "recover" || f.st === "stun" || f.st === "idle" || f.st === "move";
      const e = stepFoe(f, dt, hero(bx, bz, { slash: open ? { x: f.x, z: f.z, r: 2 } : null }), null);
      if (e.some((x) => x.k === "defeated")) defeated = true;
    }
    assert.ok(defeated && f.st === "gone", `${sp} ${f.st} hp ${f.hp}`);
  }
});

test("Tuskrump: front hits glance off; a shield block leaves it dizzy for double damage", () => {
  const f = makeFoe("b", "tuskrump", 0, 0, 1);
  f.yaw = 0; // facing +z
  const e = stepFoe(f, dt, hero(0, 1.5, { slash: { x: 0, z: 1, r: 2 } }), null);
  assert.ok(e.some((x) => x.k === "struck" && x.glance), "glance");
  assert.equal(f.hp, SPECIES.tuskrump.hp);
  const g = makeFoe("b2", "tuskrump", 0, 0, 1);
  let stunned = false;
  run(g, 4, (t, g) => hero(0, 9, { shieldBlocks: true }), (g) => { if (g.st === "stun") stunned = true; });
  assert.ok(stunned, "shield stuns the charge");
  g.st = "stun"; g.t = 1;
  const hp0 = g.hp;
  stepFoe(g, dt, hero(0, g.z + 1, { slash: { x: g.x, z: g.z, r: 2 } }), null);
  assert.equal(g.hp, hp0 - 2);
});

test("Flitwing: unreachable high up, one hit when it swoops low", () => {
  const f = makeFoe("w", "flitwing", 0, 0, 1);
  f.y = 2.4;
  stepFoe(f, dt, hero(0, 0.5, { slash: { x: 0, z: 0, r: 2 } }), null);
  assert.equal(f.hp, SPECIES.flitwing.hp);
  // Run 427 TOUGH_FOES: two hits now; the first low swoop hit only hurts it.
  f.y = 1.2; f.hitCool = 0;
  let e = stepFoe(f, dt, hero(0, 0.5, { slash: { x: 0, z: 0, r: 2 } }), null);
  assert.ok(e.some((x) => x.k === "struck" && !x.glance) && f.hp < SPECIES.flitwing.hp, "low hit lands");
  let defeated = false;
  for (let i = 0; i < 20 && !defeated; i++) {
    f.hitCool = 0;
    f.y = 1.2;
    e = stepFoe(f, dt, hero(0, 0.5, { slash: { x: 0, z: 0, r: 2 } }), null);
    defeated = e.some((x) => x.k === "defeated") || f.hp <= 0;
  }
  assert.ok(defeated, "a couple of low hits finish it");
});

test("Hopplegs: can't be hit in the air", () => {
  const f = makeFoe("h", "hopplegs", 0, 0, 1);
  f.st = "attack"; f.t = 0.5; f.y = 1.5; f.sx = 0; f.sz = 0; f.ex = 0; f.ez = 3;
  stepFoe(f, dt, hero(5, 5, { slash: { x: f.x, z: f.z, r: 2 } }), null);
  assert.equal(f.hp, SPECIES.hopplegs.hp);
});

test("Snapvine: guarded while winding up, double damage while stretched out", () => {
  const f = makeFoe("s", "snapvine", 0, 0, 1);
  f.st = "windup"; f.t = 0.4;
  stepFoe(f, dt, hero(0, 2, { slash: { x: 0, z: 0, r: 2 } }), null);
  assert.equal(f.hp, SPECIES.snapvine.hp);
  f.st = "recover"; f.t = 1; f.hitCool = 0;
  const e = stepFoe(f, dt, hero(0, 2, { slash: { x: 0, z: 0, r: 2 } }), null);
  assert.ok(e.some((x) => x.k === "struck" && !x.glance), "stretched-out hit lands");
  assert.equal(f.hp, SPECIES.snapvine.hp - 2, "double damage while stretched out");
});

test("Grubgob: a shielded club swing makes it wobble (stun)", () => {
  const f = makeFoe("g", "grubgob", 0, 0, 1);
  let stun = false, hurt = 0;
  run(f, 5, (t, f) => hero(0, 1.8, { shieldBlocks: true }), (f) => { if (f.st === "stun") stun = true; });
  assert.ok(stun);
  const g = makeFoe("g2", "grubgob", 0, 0, 1);
  const { evs } = run(g, 5, hero(0, 1.8));
  hurt = evs.filter((e) => e.k === "hurtHero").length;
  assert.ok(hurt >= 1, "hits an unshielded hero");
});

test("drop tables only roll real drop kinds; spawns use known species", () => {
  const kinds = new Set(["coin", "heart", "seed", "arrow"]);
  for (const sp of Object.keys(SPECIES)) for (let u = 0; u < 1; u += 0.01) { const d = rollDrop(sp, u); if (d) assert.ok(kinds.has(d.kind) && d.n > 0); }
  for (const s of SPAWNS) assert.ok(SPECIES[s.sp], s.id);
  assert.equal(new Set(SPAWNS.map((s) => s.id)).size, SPAWNS.length);
});

// ---- batch 2
test("Stingtail: pincers guard its face; side hits land, and front hits land right after its tail strike", () => {
  const f = makeFoe("s", "stingtail", 0, 0, 1);
  f.yaw = 0; f.st = "idle";
  const front = stepFoe(f, dt, hero(0, 1.2, { slash: { x: 0, z: 0.6, r: 2 } }), null);
  assert.ok(front.some((e) => e.k === "struck" && e.glance), "front glances");
  const g = makeFoe("s2", "stingtail", 0, 0, 1);
  g.yaw = 0; g.st = "idle";
  const side = stepFoe(g, dt, hero(1.4, 0, { slash: { x: 0.7, z: 0, r: 2 } }), null);
  assert.ok(side.some((e) => e.k === "struck" && !e.glance), "side lands");
  const h = makeFoe("s3", "stingtail", 0, 0, 1);
  h.yaw = 0; h.st = "recover"; h.t = 0.8;
  const after = stepFoe(h, dt, hero(0, 1.2, { slash: { x: 0, z: 0.6, r: 2 } }), null);
  assert.ok(after.some((e) => e.k === "struck" && !e.glance), "front lands while it recovers");
});

test("Hisslet slithers in from afar before it rears up to strike", () => {
  const f = makeFoe("h", "hisslet", 0, 0, 1);
  let closest = 9;
  const { seen } = run(f, 10, hero(0, 8), (f) => { closest = Math.min(closest, Math.hypot(f.x, f.z - 8)); });
  assert.ok(closest < 3.3, `closed in ${closest}`);
  assert.ok(seen.has("move") && seen.has("windup") && seen.has("attack"), [...seen].join());
});

test("Shellbug flips (stun) after ramming a raised shield", () => {
  const f = makeFoe("b", "shellbug", 0, 0, 1);
  const { seen } = run(f, 8, hero(0, 8, { shieldBlocks: true }));
  assert.ok(seen.has("stun"), [...seen].join());
});

// ---- batch 3
test("Hogbrute / Rattlebones guard the front; the opening after their swing lets a front cut land", () => {
  for (const sp of ["hogbrute", "rattlebones"]) {
    const f = makeFoe("g", sp, 0, 0, 1);
    f.yaw = 0; f.st = "idle";
    assert.ok(stepFoe(f, dt, hero(0, 1.2, { slash: { x: 0, z: 0.6, r: 2 } }), null).some((e) => e.k === "struck" && e.glance), `${sp} front glances`);
    const g = makeFoe("g2", sp, 0, 0, 1);
    g.yaw = 0; g.st = "recover"; g.t = 0.8;
    assert.ok(stepFoe(g, dt, hero(0, 1.2, { slash: { x: 0, z: 0.6, r: 2 } }), null).some((e) => e.k === "struck" && !e.glance), `${sp} opening`);
  }
});

test("Rattlebones staggers (stun) when its chop hits a raised shield", () => {
  const f = makeFoe("r", "rattlebones", 0, 0, 1);
  const { seen } = run(f, 8, hero(0, 1.8, { shieldBlocks: true }));
  assert.ok(seen.has("stun"), [...seen].join());
});

test("Brambleback's spines guard it until it tucks them in after a roll", () => {
  const f = makeFoe("b", "brambleback", 0, 0, 1);
  f.yaw = 0; f.st = "idle";
  assert.ok(stepFoe(f, dt, hero(0, 1.2, { slash: { x: 0, z: 0.6, r: 2 } }), null).some((e) => e.k === "struck" && e.glance));
  const g = makeFoe("b2", "brambleback", 0, 0, 1);
  g.yaw = 0; g.st = "stun"; g.t = 1;
  assert.ok(stepFoe(g, dt, hero(0, 1.2, { slash: { x: 0, z: 0.6, r: 2 } }), null).some((e) => e.k === "struck" && !e.glance));
});

test("Dashclaw can't be cut mid-leap, only on the ground", () => {
  const f = makeFoe("d", "dashclaw", 0, 0, 1);
  f.st = "attack"; f.t = 0.4; f.y = 1.5; f.sx = 0; f.sz = 0; f.ex = 0; f.ez = 3;
  assert.ok(stepFoe(f, dt, hero(0, 1.2, { slash: { x: 0, z: 0.6, r: 2 } }), null).some((e) => e.k === "struck" && e.glance));
});

// ---- batch 4
test("Ironback / Snapshell flip (stun) after ramming a raised shield", () => {
  for (const sp of ["ironback", "snapshell"]) {
    const f = makeFoe("c", sp, 0, 0, 1);
    const { seen } = run(f, 8, hero(0, 8, { shieldBlocks: true }));
    assert.ok(seen.has("stun"), `${sp} ${[...seen].join()}`);
  }
});

test("Boulderback guards the front; stun / recover opens a front cut", () => {
  const f = makeFoe("b", "boulderback", 0, 0, 1);
  f.yaw = 0; f.st = "idle";
  assert.ok(stepFoe(f, dt, hero(0, 1.6, { slash: { x: 0, z: 0.8, r: 2 } }), null).some((e) => e.k === "struck" && e.glance), "front glances");
  const g = makeFoe("b2", "boulderback", 0, 0, 1);
  g.yaw = 0; g.st = "stun"; g.t = 1;
  assert.ok(stepFoe(g, dt, hero(0, 1.6, { slash: { x: 0, z: 0.8, r: 2 } }), null).some((e) => e.k === "struck" && !e.glance), "stun opens");
});

test("Coilcrusher: guarded while winding up, double damage while stretched out", () => {
  const f = makeFoe("c", "coilcrusher", 0, 0, 1);
  f.st = "windup"; f.t = 0.4;
  stepFoe(f, dt, hero(0, 2, { slash: { x: 0, z: 0, r: 2 } }), null);
  assert.equal(f.hp, SPECIES.coilcrusher.hp);
  f.st = "recover"; f.t = 1; f.hitCool = 0;
  const e = stepFoe(f, dt, hero(0, 2, { slash: { x: 0, z: 0, r: 2 } }), null);
  assert.ok(e.some((x) => x.k === "struck" && !x.glance));
  assert.equal(f.hp, SPECIES.coilcrusher.hp - 2);
});

test("Hangspinner: hard back glances; soft belly opens after the drop (recover/stun)", () => {
  const f = makeFoe("h", "hangspinner", 0, 0, 1);
  f.yaw = 0; f.st = "idle"; f.y = 0;
  assert.ok(stepFoe(f, dt, hero(0, 1.2, { slash: { x: 0, z: 0.6, r: 2 } }), null).some((e) => e.k === "struck" && e.glance));
  const g = makeFoe("h2", "hangspinner", 0, 0, 1);
  g.yaw = 0; g.st = "recover"; g.t = 0.8; g.y = 0;
  assert.ok(stepFoe(g, dt, hero(0, 1.2, { slash: { x: 0, z: 0.6, r: 2 } }), null).some((e) => e.k === "struck" && !e.glance));
});

test("Broodweaver can't be cut mid-pounce, only on the ground", () => {
  const f = makeFoe("w", "broodweaver", 0, 0, 1);
  f.st = "attack"; f.t = 0.4; f.y = 1.5; f.sx = 0; f.sz = 0; f.ex = 0; f.ez = 3;
  assert.ok(stepFoe(f, dt, hero(0, 1.2, { slash: { x: 0, z: 0.6, r: 2 } }), null).some((e) => e.k === "struck" && e.glance));
});

// ---- batch 5
test("Stonesentry sleeps until you're close, its stone front glances, and it opens up after it thumps down", () => {
  const f = makeFoe("st", "stonesentry", 0, 0, 1);
  const far = run(f, 3, hero(0, 8));
  assert.ok(!far.seen.has("windup"), "asleep at 8 m");
  const g = makeFoe("st2", "stonesentry", 0, 0, 1);
  g.yaw = 0; g.st = "idle";
  assert.ok(stepFoe(g, dt, hero(0, 1.2, { slash: { x: 0, z: 0.6, r: 2 } }), null).some((e) => e.k === "struck" && e.glance), "front glances");
  const h = makeFoe("st3", "stonesentry", 0, 0, 1);
  h.yaw = 0; h.st = "recover"; h.t = 0.6; h.y = 0;
  assert.ok(stepFoe(h, dt, hero(0, 1.2, { slash: { x: 0, z: 0.6, r: 2 } }), null).some((e) => e.k === "struck" && !e.glance), "landing opening");
});

// ---- batch 6
test("Reedscale / Rattlebones Archer: shoot from range; a raised shield blocks the shot", () => {
  for (const sp of ["reedarcher", "bonesarcher"]) {
    const f = makeFoe("a", sp, 0, 0, 1);
    const { seen, evs } = run(f, 8, hero(0, 8));
    assert.ok(seen.has("windup") && seen.has("attack"), `${sp} ${[...seen]}`);
    assert.ok(evs.some((e) => e.k === "hurtHero") || evs.some((e) => e.k === "attack"), `${sp} fires`);
    const g = makeFoe("a2", sp, 0, 0, 1);
    const blocked = run(g, 8, hero(0, 8, { shieldBlocks: true }));
    assert.ok(blocked.evs.some((e) => e.k === "blocked") || blocked.seen.has("stun"), `${sp} shield`);
  }
});

test("Gloomknight: front armour glances until half HP is chipped; back cuts always land", () => {
  const f = makeFoe("g", "gloomknight", 0, 0, 1);
  f.yaw = 0; f.st = "idle"; f.hp = SPECIES.gloomknight.hp;
  assert.ok(stepFoe(f, dt, hero(0, 1.4, { slash: { x: 0, z: 0.7, r: 2 } }), null).some((e) => e.k === "struck" && e.glance), "front glances");
  const g = makeFoe("g2", "gloomknight", 0, 0, 1);
  g.yaw = 0; g.st = "idle";
  assert.ok(stepFoe(g, dt, hero(0, -1.4, { slash: { x: 0, z: -0.7, r: 2 } }), null).some((e) => e.k === "struck" && !e.glance), "back lands");
  const h = makeFoe("g3", "gloomknight", 0, 0, 1);
  h.yaw = 0; h.st = "idle"; h.hp = 3; // plates off
  assert.ok(stepFoe(h, dt, hero(0, 1.4, { slash: { x: 0, z: 0.7, r: 2 } }), null).some((e) => e.k === "struck" && !e.glance), "low-hp front lands");
});

test("Gilded Hangspinner: hard back glances; soft belly opens after the drop", () => {
  const f = makeFoe("h", "gildedhang", 0, 0, 1);
  f.yaw = 0; f.st = "idle"; f.y = 0;
  assert.ok(stepFoe(f, dt, hero(0, 1.2, { slash: { x: 0, z: 0.6, r: 2 } }), null).some((e) => e.k === "struck" && e.glance));
  const g = makeFoe("h2", "gildedhang", 0, 0, 1);
  g.yaw = 0; g.st = "recover"; g.t = 0.8; g.y = 0;
  assert.ok(stepFoe(g, dt, hero(0, 1.2, { slash: { x: 0, z: 0.6, r: 2 } }), null).some((e) => e.k === "struck" && !e.glance));
});

// ---- batch 7
test("Ironhulk: front armour glances at full HP; back cuts land", () => {
  const f = makeFoe("i", "ironhulk", 0, 0, 1);
  f.yaw = 0; f.st = "idle";
  assert.ok(stepFoe(f, dt, hero(0, 1.5, { slash: { x: 0, z: 0.8, r: 2 } }), null).some((e) => e.k === "struck" && e.glance));
  const g = makeFoe("i2", "ironhulk", 0, 0, 1);
  g.yaw = 0; g.st = "idle";
  assert.ok(stepFoe(g, dt, hero(0, -1.5, { slash: { x: 0, z: -0.8, r: 2 } }), null).some((e) => e.k === "struck" && !e.glance));
});

test("Hexrobe / Duskmage: ranged spell can be shielded", () => {
  for (const sp of ["hexrobe", "duskmage"]) {
    const f = makeFoe("m", sp, 0, 0, 1);
    const { seen, evs } = run(f, 8, hero(0, 8, { shieldBlocks: true }));
    assert.ok(seen.has("attack"), sp);
    assert.ok(evs.some((e) => e.k === "blocked") || seen.has("stun"), `${sp} shield`);
  }
});
