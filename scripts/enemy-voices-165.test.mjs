// NUM-165 stage 3A: every enemy kind has its own notice / attack / hurt / death sound, every clip file exists,
// and no two kinds share a clip in those four slots. Regional Fangs count as one family; each of the 24 Fang types
// has its own fixed playback pitch.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { createHash } from "node:crypto";

const root = new URL("../", import.meta.url);
const read = (p) => readFileSync(new URL(p, root), "utf8");
const voices = read("src/game/enemyVoices.ts");
const soldiers = read("src/game/world3d/soldiers/Soldiers.tsx");
const fangTypes = read("src/game/world3d/fangTypes.ts");
const file = (n) => new URL("public/game/sfx/" + n + ".mp3", root);
const SLOTS = ["notice", "attack", "hurt", "death"];

function families() {
  const out = {};
  for (const m of voices.matchAll(/\n  (\w+): \{ notice: "([\w-]+)", attack: "([\w-]+)", hurt: "([\w-]+)", death: "([\w-]+)" \},/g)) {
    out[m[1]] = { notice: m[2], attack: m[3], hurt: m[4], death: m[5] };
  }
  return out;
}
function soldierKinds() {
  const out = {};
  const down = soldiers.match(/const DOWN_SOUNDS[^=]*= \{([^}]*)\}/);
  assert.ok(down, "DOWN_SOUNDS");
  for (const kind of ["rustback", "thornkin", "cinderjaw", "dunejackal", "frostmaw", "hollowknight"]) {
    const m = soldiers.match(new RegExp("\\n  " + kind + ": \\{([^\\n]*)\\},"));
    assert.ok(m, kind + " row");
    const get = (f) => (m[1].match(new RegExp("\\b" + f + ': "([\\w-]+)"')) || [])[1];
    const d = (down[1].match(new RegExp(kind + ': "([\\w-]+)"')) || [])[1];
    out[kind] = { notice: get("alert"), attack: get("swing"), hurt: get("hurt"), death: d };
  }
  return out;
}

test("every enemy kind has all four sounds and each file exists", () => {
  const fam = families();
  for (const f of ["wolf", "fangs", "bog", "stone", "grove", "ash", "hopember", "hopfrost", "hopmarsh", "hopdunes", "hoppine", "duskguard"]) {
    assert.ok(fam[f], f + " voice family missing");
  }
  const all = { ...soldierKinds(), ...fam };
  for (const [kind, set] of Object.entries(all)) {
    for (const s of SLOTS) {
      assert.ok(set[s], kind + " has no " + s + " sound");
      assert.ok(existsSync(file(set[s])), kind + " " + s + " file missing: " + set[s]);
      assert.ok(readFileSync(file(set[s])).length > 2000, set[s] + " too small");
    }
  }
  assert.ok(existsSync(file("foe-boom")), "foe-boom missing");
  assert.ok(existsSync(file("bow-release")), "bow-release missing");
});

test("no two enemy kinds share a clip in the four slots", () => {
  const all = { ...soldierKinds(), ...families() };
  const owner = new Map();
  const hashOwner = new Map();
  for (const [kind, set] of Object.entries(all)) {
    for (const s of SLOTS) {
      const clip = set[s];
      if (owner.has(clip)) assert.equal(owner.get(clip), kind, clip + " shared by " + owner.get(clip) + " and " + kind);
      owner.set(clip, kind);
      const h = createHash("md5").update(readFileSync(file(clip))).digest("hex");
      if (hashOwner.has(h)) assert.equal(hashOwner.get(h), kind, clip + " is the same audio as another kind's clip");
      hashOwner.set(h, kind);
    }
  }
});

test("all 24 regional Fang types have different fixed pitches between 0.8 and 1.25", () => {
  const list = fangTypes.match(/export const FANG_TYPES = \[([\s\S]*?)\]/)[1];
  const types = [...list.matchAll(/"(\w+)"/g)].map((m) => m[1]);
  assert.equal(types.length, 24);
  assert.ok(voices.includes("FANG_TYPES.map("), "pitches derived from FANG_TYPES");
  const m = voices.match(/0\.8 \+ \(0\.45 \* i\) \/ \(FANG_TYPES\.length - 1\)/);
  assert.ok(m, "pitch formula");
  const pitches = types.map((_, i) => +(0.8 + (0.45 * i) / 23).toFixed(3));
  assert.equal(new Set(pitches).size, 24);
  for (const p of pitches) assert.ok(p >= 0.8 && p <= 1.25);
  assert.ok(!/FANG_PITCH[\s\S]{0,200}Math\.random/.test(voices), "pitch must not be random");
});

test("enemy death bursts use the recorded boom without rumble; the bomb explosion keeps sfx.bomb", () => {
  const wc = read("src/game/world3d/WorldCanvas.tsx");
  assert.equal((wc.match(/sfx\.bomb\(\)/g) || []).length, 1, "only the bomb explosion still calls sfx.bomb in WorldCanvas");
  assert.ok(wc.includes("sfx.bomb(); // Run 456: round 5 X1 clip"));
  for (const p of ["src/game/world3d/island/regionFoes.tsx", "src/game/world3d/duskspireCastle.tsx", "src/game/world3d/soldiers/Soldiers.tsx"]) {
    assert.ok(!read(p).includes("sfx.bomb()"), p + " still uses sfx.bomb");
    assert.ok(read(p).includes("foeDeathBoom("), p + " missing foeDeathBoom");
  }
  assert.ok(read("src/game/world3d/soldiers/Soldiers.tsx").includes('foeClip("bow-release"'), "archer bow release");
  const boom = voices.slice(voices.indexOf("export function foeDeathBoom"));
  assert.ok(!boom.includes("rumble"), "foe boom must not add rumble");
});
