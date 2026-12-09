// Run 293 FRIENDLY_FACE (Payton: "in between: real-ish body shape, friendly face"): bigger expressive eyes,
// warm blush, readable smiles, relaxed elbows; eyes, mouth and nose are named presets picked per villager.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

test("face presets are named lists for eyes, mouths and noses, with a per-villager pick", () => {
  const p = read("src/game/world3d/people/facePresets.ts");
  for (const list of ["EYE_PRESETS", "MOUTH_PRESETS", "NOSE_PRESETS"]) assert.match(p, new RegExp(`export const ${list}`));
  for (const name of ["round", "almond", "sleepy"]) assert.match(p, new RegExp(`\\b${name}:`));
  assert.match(p, /export function faceFor\(/);
});

test("villager heads use the presets: SoftEyes, SoftMouth and the nose all take the pick", () => {
  const h = read("src/game/world3d/heroes.tsx");
  assert.match(h, /const fp = faceFor\(npc\?\.moodId/);
  assert.match(h, /<SoftEyes [^>]*preset=\{fp\.eye\}/);
  assert.match(h, /<SoftMouth [^>]*preset=\{NEW_FACES \? fp\.mouth : undefined\}/);
  assert.match(h, /nose=\{heroFace \? "hero" : NEW_FACES \? fp\.nose\.kind : nf\.nose\}[^>]*noseScale=\{NEW_FACES \? fp\.nose\.scale : undefined\}/);
  // Friendly, not chibi: eyes and heads a little larger than real, within limits.
  const k = Number(h.match(/const NPC_EYE_K = NEW_FACES \? ([\d.]+) : 0\.84;/)[1]);
  assert.ok(k >= 0.95 && k <= 1.2, `eye scale ${k}`);
  const a = read("src/game/world3d/actors.tsx");
  const head = Number(a.match(/const NPC_HEAD_K = NEW_FACES \? ([\d.]+) : 0\.66;/)[1]);
  assert.ok(head > 0.66 && head <= 0.82, `head scale ${head}`);
});

test("friendly eyes have two highlights and a lash line; the live hero still uses his own eyes", () => {
  const f = read("src/game/world3d/lush/face.tsx");
  const soft = f.slice(f.indexOf("export function SoftEyes"), f.indexOf("export function SoftShut"));
  assert.equal((soft.match(/color="#ffffff"/g) || []).length, 2);
  assert.match(soft, /fLa\$\{sd\}/);
  const h = read("src/game/world3d/heroes.tsx");
  assert.match(h, /<LushEyes color=\{look\.eyes \?\? "#4a2e18"\}/);
});

test("Payton's sheets are presets: nine legwear cuts and five cloaks; villagers can wear a named legwear", () => {
  const l = read("src/game/world3d/people/legwear.ts");
  for (const n of ["brownWork", "navyBaggy", "tanKnickers", "oliveStraight", "greyStrap", "khakiStraight", "tealShorts", "tanKilt", "purpleSkirt"]) assert.match(l, new RegExp(`\\b${n}:`));
  const c = read("src/game/world3d/people/cloaks.ts");
  for (const n of ["greenWool", "rustRed", "blue", "brownFur", "darkRedFur"]) assert.match(c, new RegExp(`\\b${n}:`));
  const a = read("src/game/world3d/actors.tsx");
  assert.match(a, /const lw = hero \|\| !NEW_FACES \? undefined : legwearFor\(look\.legwear\)/);
});

test("new hero proposal (Payton's pick): dark spiky hair, simple blue-gray eyes, line nose, brown trousers, nails", () => {
  const h = read("src/game/world3d/people/heroProposal.tsx");
  // Run 432 (Payton 12/9): younger hero hair a little lighter, was #5a3b24.
  assert.match(h, /hair: "#6e4a2d"/);
  assert.match(h, /iris: "#252e3a"/);
  assert.match(h, /trousers: "#6a4428"/);
  assert.match(h, /noseLine/);
  assert.match(h, /handNailGeo/);
  const k = Number(h.match(/const LEG_K = ([\d.]+)/)[1]);
  // Run 424 SHORT_LEGS: legs ~8% shorter than the Run 379 1.013; TORSO_K pinned so the torso is not stretched.
  assert.ok(k >= 0.9 && k <= 0.97, `legs a bit shorter than Run 379 (1.013), torso pinned (${k})`);
  assert.match(h, /export const TORSO_K = 0\.97573/);
});

test("people switch: the friendly-face pass is ON by default (Run 314); ?faces=old restores the live face", () => {
  const sw = read("src/game/world3d/people/peopleSwitch.ts");
  assert.match(sw, /get\("faces"\) !== "old"/);
  const h = read("src/game/world3d/heroes.tsx");
  assert.match(h, /\(NEW_FACES \? NewFace : \{ \.\.\.NewFace, \.\.\.LiveFace \}\)/);
  const live = read("src/game/world3d/lush/faceLive.tsx");
  assert.match(live, /export function SoftEyes/);
  const a = read("src/game/world3d/actors.tsx");
  assert.match(a, /hero \? 0\.5 \+ breath \* 0\.6 : NEW_FACES \? 0\.34 \+ breath \* 0\.3 : 0\.14;/);
  const b = read("src/game/world3d/people/softBody.tsx");
  assert.match(b, /real = hi && NEW_FACES/);
});
