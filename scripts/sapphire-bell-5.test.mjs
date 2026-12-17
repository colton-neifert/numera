// NUM-5: Sapphire's giant bell, wake, Dragon-Scale Shield and flight (pure rules + wiring checks).
import { test } from "node:test";
import assert from "node:assert/strict";
import ts from "typescript";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const dir = mkdtempSync(join(tmpdir(), "sapp5-"));
const tr = (src, out) => writeFileSync(join(dir, out), ts.transpileModule(readFileSync(src, "utf8"), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } }).outputText);
tr("src/game/world3d/sapphireBell.ts", "b.mjs");
tr("src/game/durability.ts", "durability.mjs");
writeFileSync(join(dir, "sd.mjs"), ts.transpileModule(readFileSync("src/game/shieldDurability.ts", "utf8").replace('"./durability"', '"./durability.mjs"'), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } }).outputText);
const b = await import(pathToFileURL(join(dir, "b.mjs")).href);
const sd = await import(pathToFileURL(join(dir, "sd.mjs")).href);
const read = (f) => readFileSync(f, "utf8");
const flat = () => 0;

test("bell ledge sits in the cave chamber above and behind Sapphire, with a vine face to climb", () => {
  const c = { x: (b.LEDGE.x0 + b.LEDGE.x1) / 2, z: (b.LEDGE.z0 + b.LEDGE.z1) / 2 };
  assert.ok(b.inChamber(c.x, c.z), "ledge middle is inside the chamber");
  assert.ok(b.inChamber(b.BELL.x, b.BELL.z), "bell is inside the chamber");
  assert.ok(b.LEDGE.z0 > b.SAPP_LOCAL.z + 1.5, "ledge is behind her, not on top of her");
  assert.ok(b.LEDGE.rise > 2.4, "too tall to just mantle: you climb the vines");
  const L = b.vineLadder();
  assert.equal(L.deck, true);
  assert.equal(L.h, b.LEDGE.rise);
  const top = b.vineTopSpot();
  assert.ok(b.onLedge(top.x, top.z), "stepping off the vine top lands on the ledge");
  const R = b.ledgeRect(10);
  assert.equal(R.top, 10 + b.LEDGE.rise);
  assert.ok(R.x0 < R.x1 && R.z0 < R.z1);
});

test("the bell rings only from up on the ledge, in reach, and only until she is awake", () => {
  const bell = b.caveWorld(b.BELL.x, b.BELL.z - 0.8);
  const top = 5 + b.LEDGE.rise;
  assert.equal(b.canRing(bell.x, top, bell.z, 5, false), true);
  assert.equal(b.canRing(bell.x, 5, bell.z, 5, false), false, "not from the cave floor");
  assert.equal(b.canRing(bell.x, top, bell.z, 5, true), false, "not once she is awake");
  const far = b.caveWorld(b.LEDGE.x0 + 0.2, b.LEDGE.z0 + 0.2);
  assert.equal(b.canRing(far.x, top, far.z - 3, 5, false), false);
  assert.equal(b.RING_HINT, "Ring the bell · A");
});

test("bell swing and sound rings fade out", () => {
  assert.equal(b.bellSwing(-1), 0);
  assert.ok(Math.abs(b.bellSwing(0.5)) > 0.2);
  assert.ok(Math.abs(b.bellSwing(9)) < 0.01);
  const r0 = b.soundRing(0.6, 0), r1 = b.soundRing(1.6, 0);
  assert.ok(r1.r > r0.r && r1.a < r0.a, "rings grow and fade");
  assert.equal(b.soundRing(5, 2).a, 0);
});

test("wake timeline: ring, stir, stretch (grows to ride size), big yawn, gift, ready", () => {
  assert.equal(b.wakePhase(null, false), "sleep");
  assert.equal(b.wakePhase(null, true), "ready");
  const seq = [0.5, 2, 3.5, 5.5, 8, 10].map((t) => b.wakePhase(t, false));
  assert.deepEqual(seq, ["ring", "stir", "stretch", "yawn", "gift", "ready"]);
  assert.equal(b.wakePose(0.5, false).eyes, 0, "eyes shut while the bell rings");
  assert.equal(b.wakePose(2.6, false).eyes, 1, "bright open eyes once she stirs");
  assert.ok(b.wakePose(5.7, false).yawn > 0.9, "a really big yawn");
  assert.equal(b.sappScale(0), 1);
  assert.equal(b.sappScale(b.wakePose(9, false).grow), b.RIDE_SCALE);
  assert.ok(b.RIDE_SCALE >= 2.2 && b.RIDE_SCALE <= 2.6);
  const q = b.wakeQuests({ coins: 3 });
  assert.equal(q.sappWoke, 1);
  assert.equal(q.dragonShield, 1);
  assert.equal(q.dur_shield_dragon, 300);
  assert.equal(b.isWoke(q), true);
  assert.equal(b.isWoke({}), false);
  assert.equal(b.isOut(q), false);
});

test("Dragon-Scale Shield: owned from the wake, carried first, 300 blocks, softens hits", () => {
  const g = { hasShield: true, quests: b.wakeQuests({ metalShield: 1 }) };
  assert.equal(sd.shieldOwned(g, "dragon"), true);
  assert.equal(sd.carriedShield(g), "dragon");
  assert.equal(sd.SHIELD_USES.dragon, 300);
  assert.equal(sd.SHIELD_NAME.dragon, "Dragon-Scale Shield");
  assert.equal(sd.shieldUsesLeft(g.quests, "dragon"), 300);
  const q = { ...g.quests };
  for (let i = 0; i < 300; i++) sd.wearShieldOnce(q, "dragon");
  assert.equal(sd.shieldBroken(q, "dragon"), true);
  assert.equal(sd.carriedShield({ hasShield: true, quests: q }), "metal", "falls back to the steel shield");
  assert.equal(sd.guardedDamage(4, "dragon"), 2);
  assert.ok(sd.guardedDamage(10, "dragon") < sd.guardedDamage(10, "wood"));
  assert.equal(sd.guardedDamage(1, "dragon"), 1);
  assert.equal(sd.guardedDamage(5, null), 5);
  assert.equal(sd.shieldOwned({ hasShield: true, quests: { dragonShield: 1 } }, "wood"), false, "old wood rule doesn't claim the dragon shield");
});

test("Dragon-Scale Shield is wired: icon, backpack, get-item, mesh, damage", () => {
  const icons = read("src/game/components/itemIcons76.ts");
  assert.match(icons, /add\("shieldDragon", shieldDragon\(\)/);
  assert.match(icons, /if \(id === "shield" && dragonShield\) return "shieldDragon"/);
  assert.match(read("src/game/components/Backpack.tsx"), /Dragon-Scale Shield/);
  const items = read("src/game/items.ts");
  assert.match(items, /"dragonShield"/);
  assert.match(items, /dragonShield: \{ title: "You got the Dragon-Scale Shield!"/);
  assert.match(read("src/game/world3d/getItemAloft.tsx"), /case "dragonShield": return <DragonScaleShield \/>/);
  assert.match(read("src/game/world3d/heroes.tsx"), /<DragonScaleShield \/>/);
  const store = read("src/game/store.ts");
  assert.match(store, /guardedDamage\(n, "dragon"\)/);
  assert.match(store, /live\.dragonRide\) return;/);
});

test("flight: take off, climb with Jump, dive with Shift/LT, never below the floor or out over the sea", () => {
  let s = { x: 0, z: 0, alt: 0, yaw: 0, speed: 0, mode: "takeoff", t: 0 };
  for (let i = 0; i < 120; i++) s = b.stepFlight(s, { steer: 0, throttle: 0, up: false, down: false }, 1 / 30, flat);
  assert.equal(s.mode, "fly");
  assert.ok(s.alt > 6, "a gentle takeoff up into the sky");
  const a0 = s.alt;
  for (let i = 0; i < 30; i++) s = b.stepFlight(s, { steer: 0, throttle: 1, up: true, down: false }, 1 / 30, flat);
  assert.ok(s.alt > a0 + 5, "hold Jump to climb");
  assert.ok(s.z < -10, "forward is -Z at yaw 0, like the hero");
  for (let i = 0; i < 600; i++) s = b.stepFlight(s, { steer: 0, throttle: 0, up: false, down: true }, 1 / 30, flat);
  assert.equal(s.alt, b.FLY.minAlt, "dive stops at her low glide height");
  const y0 = s.yaw;
  s = b.stepFlight(s, { steer: 1, throttle: 0, up: false, down: false }, 0.5, flat);
  assert.ok(s.yaw < y0, "steer turns her");
  let far = { ...s, x: 5000, z: 5000 };
  far = b.stepFlight(far, { steer: 0, throttle: 0, up: false, down: false }, 0.1, flat);
  const B = b.ISLE_BOUND;
  assert.ok(((far.x - B.x) / B.rx) ** 2 + ((far.z - B.z) / B.rz) ** 2 <= 1.0001, "she stays over the island");
  for (let i = 0; i < 2000; i++) s = b.stepFlight(s, { steer: 0, throttle: 0, up: true, down: false }, 1 / 30, flat);
  assert.equal(s.alt, b.FLY.maxAlt);
});

test("landing: only on safe dry flat ground, then she rests on the ground", () => {
  const dry = (x, z) => 4, wetNo = () => false;
  assert.equal(b.safeLanding(0, 0, dry, wetNo), true);
  assert.equal(b.safeLanding(0, 0, () => -3, wetNo), false, "not the sea");
  assert.equal(b.safeLanding(0, 0, dry, () => true), false, "not a lake or pond");
  assert.equal(b.safeLanding(0, 0, (x) => x * 2, wetNo), false, "not a steep slope");
  let s = { x: 0, z: 0, alt: 12, yaw: 0, speed: 10, mode: "land", t: 0 };
  for (let i = 0; i < 300; i++) s = b.stepFlight(s, { steer: 0, throttle: 0, up: false, down: false }, 1 / 30, flat);
  assert.equal(s.mode, "ground");
  assert.equal(s.alt, 0);
  assert.equal(s.speed, 0);
  const g2 = b.stepFlight(s, { steer: 1, throttle: 1, up: true, down: false }, 0.5, flat);
  assert.equal(g2.x, s.x, "on the ground she waits for you");
});

test("wing flaps: slow and big, one downstroke whoomp per beat", () => {
  assert.ok(b.FLAP_RATE.fly <= 0.8 && b.FLAP_RATE.fly > 0.3, "slow beats");
  assert.equal(b.wingFlap(0), 0);
  assert.ok(Math.abs(b.wingFlap(0.62) - 1) < 1e-9, "wings all the way up");
  assert.ok(b.wingFlap(0.9) < 0.3, "then a quick hard downstroke");
  let n = 0, ph = 0;
  for (let i = 0; i < 300; i++) { const p0 = ph; ph += b.FLAP_RATE.fly / 30; if (b.crossedDownstroke(p0, ph)) n++; }
  assert.equal(n, Math.floor(b.FLAP_RATE.fly * 10 + 0.34), "one whoomp per beat");
});

test("her spot is saved where you land; chase camera rides behind and above", () => {
  assert.equal(b.savedSpot({}), null);
  assert.deepEqual(b.savedSpot({ sappOut: 1 }), b.FIRST_OUT);
  assert.deepEqual(b.savedSpot({ sappOut: 1, sappX: 12.3, sappZ: -4.5 }), { x: 12.3, z: -4.5 });
  assert.equal(b.roundPos(3.14159), 3.1);
  const c = b.chaseCam(0, 10, 0, 0, 10);
  assert.ok(c.z > 5 && c.y > 10 && c.lz < 0, "behind (+Z) and above, looking ahead (-Z)");
});

test("wired in: hooks, SFX clips and the cave / overworld art", () => {
  const wc = read("src/game/world3d/WorldCanvas.tsx");
  assert.match(wc, /live\.dragonRide \|\| \/\/ NUM-5/);
  assert.match(wc, /<SapphireBell \/>/);
  assert.match(wc, /flyAxes\.steer = axes\.steer/);
  assert.match(read("src/game/world3d/live.ts"), /dragonRide: false/);
  assert.match(read("src/game/world3d/actors.tsx"), /hero && live\.dragonRide && !act/);
  const art = read("src/game/world3d/sapphireBellArt.tsx");
  for (const clip of ["sapphire-bell", "sapphire-yawn", "sapphire-flap"]) {
    assert.match(art, new RegExp('"' + clip + '"'));
    assert.ok(readFileSync("public/game/sfx/" + clip + ".mp3").length > 4000, clip + " clip present");
  }
  assert.match(art, /rate: 0\.8/);
  assert.match(art, /rumbleKind\("bigImpact"\)/);
  assert.match(art, /revealItem\("dragonShield", true\)/);
  assert.doesNotMatch(art, /kind: "wood"/, "the bell arch is stone, no wooden frame");
  const sapp = read("src/game/world3d/sapphire.tsx");
  assert.match(sapp, /openEyeTex/);
  assert.match(read("src/game/actionLabel.ts"), /sappAct\.label/);
});
