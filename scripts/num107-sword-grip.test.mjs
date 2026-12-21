// NUM-107: the hero holds gear weapons (Leafblade, Giant Glowing Sword, Knight Sword, Tusk Club, Lance, Fallen Stick...)
// the same way as his own swords: grip in the fist, blade running down -Y inside heroBlade (forward/down), never backward.
import { test } from "node:test";
import assert from "node:assert/strict";
import ts from "typescript";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import * as THREE from "three";

const root = new URL("../", import.meta.url);
const read = (p) => readFileSync(new URL(p, root), "utf8");
const threePath = pathToFileURL(new URL("node_modules/three/build/three.module.js", root).pathname).href;
const bguPath = pathToFileURL(new URL("node_modules/three/examples/jsm/utils/BufferGeometryUtils.js", root).pathname).href;
const dir = mkdtempSync(join(tmpdir(), "num107-"));
const js = (p) => ts.transpileModule(read(p), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020, jsx: ts.JsxEmit.ReactJSX } }).outputText;
const fix = (s, from, to) => s.split('from "' + from + '"').join('from "' + to + '"').split("from '" + from + "'").join('from "' + to + '"');
const three = (s) => fix(fix(s, "three", threePath), "three/examples/jsm/utils/BufferGeometryUtils.js", bguPath);
writeFileSync(join(dir, "foeGeo.mjs"), three(js("src/game/world3d/compendium/foeGeo.ts")));
writeFileSync(join(dir, "foeWeapons.mjs"), fix(three(js("src/game/world3d/soldiers/foeWeapons.ts")), "../compendium/foeGeo", "./foeGeo.mjs"));
writeFileSync(join(dir, "swm.mjs"), fix(fix(three(js("src/game/world3d/soldiers/soldierWeaponModels.ts")), "../compendium/foeGeo", "./foeGeo.mjs"), "./foeWeapons", "./foeWeapons.mjs"));
writeFileSync(join(dir, "durability.mjs"), js("src/game/durability.ts"));
let hg = js("src/game/heroGear.ts");
hg = fix(hg, "./world3d/soldiers/foeWeapons", "./foeWeapons.mjs");
hg = fix(hg, "./durability", "./durability.mjs");
writeFileSync(join(dir, "heroGear.mjs"), hg);
const M = await import(pathToFileURL(join(dir, "swm.mjs")));
const H = await import(pathToFileURL(join(dir, "heroGear.mjs")));

const held = read("src/game/world3d/HeldGear.tsx");

/** The wrapper <group> that carries the weapon mesh inside HeldGear. */
function wrapper() {
  const m = held.match(/<group scale=\{k\}([^>]*)>/);
  assert.ok(m, "HeldGear wrapper <group scale={k} ...> exists");
  const attrs = m[1];
  const rot = attrs.match(/rotation=\{\[([^\]]+)\]\}/);
  const pos = attrs.match(/position=\{\[([^\]]+)\]\}/);
  const nums = (s) => s.split(",").map((x) => Function("Math", "return (" + x.trim() + ")")(Math));
  return { rot: rot ? nums(rot[1]) : [0, 0, 0], pos: pos ? nums(pos[1]) : [0, 0, 0] };
}

function wrapperMatrix() {
  const w = wrapper();
  const o = new THREE.Object3D();
  o.rotation.set(w.rot[0], w.rot[1], w.rot[2]);
  o.position.set(w.pos[0], w.pos[1], w.pos[2]);
  o.updateMatrix();
  return o.matrix;
}

const melee = H.ALL_GEAR.filter((g) => g.kind === "melee");

test("HeldGear turns the +Y soldier weapon models half a turn so they run down -Y like the hero's swords", () => {
  assert.ok(melee.length >= 6, "there are held melee gear weapons");
  const axis = new THREE.Vector3(0, 1, 0).transformDirection(wrapperMatrix());
  assert.ok(axis.y < -0.999, "gear +Y (toward the tip) maps to heroBlade -Y, got y=" + axis.y.toFixed(3));
});

test("every held melee gear weapon puts its striking end on the -Y side and keeps its hilt at the hand grip", () => {
  const mat = wrapperMatrix();
  for (const g of melee) {
    const m = M.weaponModel(g.model);
    const pos = m.geo.attributes.position;
    let minY = Infinity, maxY = -Infinity;
    const v = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(mat);
      minY = Math.min(minY, v.y);
      maxY = Math.max(maxY, v.y);
    }
    assert.ok(-minY > maxY, g.id + ": blade reaches further down -Y (" + minY.toFixed(2) + ") than the pommel up +Y (" + maxY.toFixed(2) + ")");
    // The grip sits at the model origin; the flip must not slide it out of the fist (heroBlade origin = grip).
    const grip = new THREE.Vector3(0, 0, 0).applyMatrix4(mat);
    assert.ok(grip.length() < 0.02, g.id + ": hilt stays at the hand grip");
    // Pommel end stays close to the grip, like the hero swords (handle above the fist is short).
    assert.ok(maxY < 0.35, g.id + ": pommel stays just above the fist");
  }
});

test("the hero's own swords are built down -Y from the grip (reference orientation)", () => {
  const heroes = read("src/game/world3d/heroes.tsx");
  const sword = heroes.slice(heroes.indexOf("export function HeroSword"));
  const body = sword.slice(0, sword.indexOf("\n}\n"));
  assert.match(body, /position=\{\[0, -0\.085, 0\]\}/, "steel crossguard sits below the grip (-Y)");
  assert.match(body, /position=\{\[0, 0\.06, 0\]\}/, "steel grip wraps around the origin");
  // Sword trail samples the blade along -Y of heroBlade.
  assert.match(read("src/game/world3d/swordTrail.tsx"), /new THREE\.Vector3\(0, -0\.74, 0\)/);
});

test("the flip lives only in HeldGear: bows, shields and back-sheathed gear are not touched", () => {
  const hero = read("src/game/world3d/AuthoredHero.tsx");
  assert.match(hero, /<group name="gear">\s*<HeldGear \/>\s*<\/group>/, "gear group itself is unrotated");
  assert.match(held, /equippedGear\(heroWearShown\(s, fresh\)\.quests, "melee"\)/, "HeldGear only draws the equipped melee gear");
  const users = ["src/game/world3d/AuthoredHero.tsx", "src/game/world3d/actors.tsx"].map(read).join("\n");
  assert.equal((users.match(/<HeldGear \/>/g) || []).length, 2, "HeldGear is only mounted inside heroBlade");
});
