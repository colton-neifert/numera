// NUM-113: Learnable Hurricane Spin Attack, Dizzy Recovery & Cartoon Tweeting-Birds SFX.
import { test } from "node:test";
import assert from "node:assert/strict";
import ts from "typescript";
import { existsSync, mkdtempSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const dir = mkdtempSync(join(tmpdir(), "num113-spin-"));
writeFileSync(
  join(dir, "hurricaneSpin.mjs"),
  ts.transpileModule(readFileSync("src/game/hurricaneSpin.ts", "utf8"), {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 },
  }).outputText,
);
const h = await import(pathToFileURL(join(dir, "hurricaneSpin.mjs")).href);

function freshSpinState() {
  return {
    chargeHold: 0,
    charging: false,
    chargeU: 0,
    chargeLvl: 0,
    spinning: false,
    spinU: 0,
    spinLvl: 0,
    spinDur: 0.85,
    spinHurricane: false,
    spinTurns: 3,
    dizzyT: 0,
  };
}

test("spin attack is locked until learned from Ash and persists cleanly (with legacy save compatibility)", () => {
  assert.equal(h.SPIN_TRAINER_ID, "ash");
  assert.equal(h.hasLearnedSpin(null), false);
  assert.equal(h.hasLearnedSpin({ spinLearned: false, quests: {} }), false);
  assert.equal(h.hasLearnedSpin({ spinLearned: false, quests: { ash: 1 } }), false);
  assert.equal(h.hasLearnedSpin({ spinLearned: true, quests: {} }), true);
  assert.equal(h.hasLearnedSpin({ spinLearned: false, quests: { spinLearned: 1 } }), true);
  // Backward compatibility: legacy saves that already finished Ash's spin lesson (quests.ash >= 2)
  assert.equal(h.hasLearnedSpin({ spinLearned: false, quests: { ash: 2 } }), true);

  // Holding attack while locked does not charge or spin, and emits trainer hint after 0.55s
  const st = freshSpinState();
  let hinted = false;
  for (let i = 0; i < 40; i++) {
    const r = h.stepHurricaneSpin(st, { dt: 0.05, held: true, learned: false, canCharge: true });
    if (r.lockedHoldHint) hinted = true;
    assert.equal(st.charging, false);
    assert.equal(st.spinning, false);
  }
  assert.equal(hinted, true);
  const rel = h.stepHurricaneSpin(st, { dt: 0.05, held: false, learned: false, canCharge: true });
  assert.equal(rel.startedSpin, false);
  assert.equal(st.spinning, false);

  // Store persistence & Ash dialogue wiring
  const storeSrc = readFileSync("src/game/store.ts", "utf8");
  assert.match(storeSrc, /spinLearned:\s*false/);
  assert.match(storeSrc, /learnSpin:\s*\(\)\s*=>\s*set\(\{\s*spinLearned:\s*true/);
  assert.match(storeSrc, /spinLearned:\s*Boolean\(s\.spinLearned\)/);

  const dialSrc = readFileSync("src/game/dialogue.ts", "utf8");
  assert.match(dialSrc, /act:\s*"learn-spin"/);
  const chronSrc = readFileSync("src/game/chronicle.ts", "utf8");
  assert.match(chronSrc, /act === "learn-spin"/);
  assert.match(chronSrc, /learnSpin\(\)/);
});

test("no magic meter or magic cost blocks charging or releasing the spin", () => {
  assert.equal(h.SPIN_MAGIC_COST, 0);
  const st = freshSpinState();
  for (let i = 0; i < 20; i++) {
    h.stepHurricaneSpin(st, { dt: 0.05, held: true, learned: true, canCharge: true });
  }
  assert.equal(st.charging, true);
  assert.equal(st.chargeLvl, 1);
  const rel = h.stepHurricaneSpin(st, { dt: 0.05, held: false, learned: true, canCharge: true });
  assert.equal(rel.startedSpin, true);
  assert.equal(rel.startedHurricane, false);
  assert.equal(st.spinning, true);

  // Quick spin finishes cleanly without dizzy
  let dizzyFired = false;
  for (let i = 0; i < 30; i++) {
    const r = h.stepHurricaneSpin(st, { dt: 0.05, held: false, learned: true, canCharge: true });
    if (r.startedDizzy) dizzyFired = true;
  }
  assert.equal(st.spinning, false);
  assert.equal(dizzyFired, false);
  assert.equal(st.dizzyT, 0);
});

test("longer hold triggers extended crazy Hurricane Spin and transitions into dizzy recovery afterward", () => {
  const st = freshSpinState();
  // Hold for 2.4s -> Tier 3 Max Hurricane Spin
  for (let i = 0; i < 48; i++) {
    h.stepHurricaneSpin(st, { dt: 0.05, held: true, learned: true, canCharge: true });
  }
  assert.equal(st.charging, true);
  assert.equal(st.chargeLvl, 3);

  const rel = h.stepHurricaneSpin(st, { dt: 0.05, held: false, learned: true, canCharge: true });
  assert.equal(rel.startedSpin, true);
  assert.equal(rel.startedHurricane, true);
  assert.equal(st.spinning, true);
  assert.equal(st.spinHurricane, true);
  assert.ok(st.spinDur >= 2.2 && st.spinDur <= 3.0, "hurricane dur in [2.2, 3.0]: " + st.spinDur);
  assert.ok(st.spinTurns >= 10, "many wild rotations: " + st.spinTurns);

  // Run through the Hurricane Spin until it completes and enters dizzy state
  let dizzyFired = false;
  for (let i = 0; i < 80 && st.spinning; i++) {
    const r = h.stepHurricaneSpin(st, { dt: 0.05, held: false, learned: true, canCharge: true });
    if (r.startedDizzy) dizzyFired = true;
  }
  assert.equal(st.spinning, false);
  assert.equal(dizzyFired, true);
  assert.equal(st.dizzyT, h.SPIN_DIZZY_DUR_S);

  // Cannot start charging a new spin while dizzy
  h.stepHurricaneSpin(st, { dt: 0.5, held: true, learned: true, canCharge: true });
  assert.equal(st.charging, false);
  assert.ok(st.dizzyT > 0 && st.dizzyT < h.SPIN_DIZZY_DUR_S);

  // Dizzy ticks all the way down to 0
  for (let i = 0; i < 40; i++) {
    h.stepHurricaneSpin(st, { dt: 0.05, held: false, learned: true, canCharge: true });
  }
  assert.equal(st.dizzyT, 0);
});

test("new ElevenLabs spin & dizzy-birds audio files exist and replace legacy spin SFX", () => {
  for (const name of ["spin-hurricane-113.mp3", "dizzy-birds-113.mp3"]) {
    const p = join("public/game/sfx", name);
    assert.ok(existsSync(p), "missing audio file: " + p);
    assert.ok(statSync(p).size > 4000, "audio file too small: " + p);
  }

  const audioSrc = readFileSync("src/game/audio.ts", "utf8");
  assert.match(audioSrc, /spinHurricane:\s*"spin-hurricane-113"/);
  assert.match(audioSrc, /dizzyBirds:\s*"dizzy-birds-113"/);
  assert.match(audioSrc, /export function spinHurricaneSfx/);
  assert.match(audioSrc, /export function dizzyBirdsSfx/);
  assert.doesNotMatch(audioSrc, /spin:\s*\(\)\s*=>\s*\{\s*swish\("heavy"\)/);

  const wcSrc = readFileSync("src/game/world3d/WorldCanvas.tsx", "utf8");
  assert.match(wcSrc, /stepHurricaneSpin/);
  assert.match(wcSrc, /sfx\.dizzyBirds\(\)/);
  assert.match(wcSrc, /sfx\.spin\(spinRes\.startedHurricane, live\.spinLvl\)/);

  const actorsSrc = readFileSync("src/game/world3d/actors.tsx", "utf8");
  assert.match(actorsSrc, /<HurricaneSpinFx\s*\/>/);
  assert.match(actorsSrc, /<DizzyBirdsRing\s*\/>/);
});
