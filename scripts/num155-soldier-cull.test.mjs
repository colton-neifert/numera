// NUM-155: the soldier-camps parent spans every camp on the island, so distance culling must never hide it as one
// group (that made soldiers near the hero vanish, leaving only shadows). Each camp / soldier is culled on its own.
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

function await0(x) { return x; }
const root = new URL("..", import.meta.url).pathname;
const src = (p) => readFileSync(root + p, "utf8");

test("NUM-155: PerfDistanceCull never culls the soldier-camps parent and visits its children", () => {
  const s = src("src/game/world3d/perfCull.tsx");
  const i = s.indexOf('ch.name === "soldier-camps" || ch.name === "region-foes"');
  assert.ok(i > 0, "soldier-camps / region-foes special case missing");
  for (const n of ["soldier-camps", "region-foes"]) assert.ok(s.includes('ch.name === "' + n + '"'), n + " exempt from parent culling");
  // Duskspire guards live under duskspire-castle, which hides itself by its own distance (duskspireCastle.tsx), and the
  // guard group is local to the castle, so it must not be a named detail group with a world-wide centre.
  const R = await0(src("src/game/world3d/perfCullRules.ts"));
  assert.doesNotMatch(R, /duskspire-ghost-guards|region-foes/, "guards and hoppers are not named detail groups");
  const block = s.slice(i, i + 260);
  assert.match(block, /restore\(prev\)/, "a previously hidden soldier-camps parent is restored");
  assert.match(block, /visit\(ch\)/, "children of soldier-camps are visited");
  assert.match(block, /continue;/);
  const visit = s.indexOf("const visit = (k: THREE.Object3D) => {");
  assert.ok(visit > 0 && i > visit && i < s.indexOf("inspect(ch)", visit), "special case must come before inspect");
  assert.match(src("src/game/world3d/soldiers/Soldiers.tsx"), /name=\{"camp-" \+ c\.id\}/);
});

const probe = String.raw`globalThis.window={location:{search:"?island=1"},localStorage:{getItem:()=>null,setItem(){}},addEventListener(){}};globalThis.localStorage=window.localStorage;console.warn=()=>{};
import assert from "node:assert/strict";
const P = await import("./src/game/world3d/perfCullRules.ts");
const D = await import("./src/game/world3d/soldiers/soldierDefs.ts");
const camps = D.CAMPS;
assert.ok(camps.length >= 6, "camps loaded");
const fm = camps.find((c) => c.id === "fm1");
assert.ok(!P.detailHidden(fm.x, fm.z, fm.x, fm.z, false), "camp the hero stands in stays");
const far = camps.filter((c) => Math.hypot(c.x - fm.x, c.z - fm.z) > 700);
assert.ok(far.length > 0, "some camps are far from fm1");
for (const c of far) assert.ok(P.detailHidden(fm.x, fm.z, c.x, c.z, false), "far camp hides on its own " + c.id);
console.log("ok", camps.length, far.length);
`;

test("NUM-155: per-camp distance hiding keeps the camp the hero stands in and still hides far camps", () => {
  const raw = execFileSync(process.execPath, ["--import", "./scripts/_tsregister.mjs", "--input-type=module", "-e", probe], { cwd: root, encoding: "utf8", maxBuffer: 1 << 24 });
  assert.match(raw, /ok/);
});
