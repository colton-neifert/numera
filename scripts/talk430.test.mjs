// Run 430: toddler talk polish rules (babble voices, moods, pose per line, overhead snippets, smooth flee).
import { test } from "node:test";
import assert from "node:assert/strict";
import ts from "typescript";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
const dir = mkdtempSync(join(tmpdir(), "talk430-"));
const tp = (f) => ts.transpileModule(readFileSync(f, "utf8"), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } }).outputText;
const load = async (src, name) => { writeFileSync(join(dir, name), tp(src)); return import(pathToFileURL(join(dir, name)).href); };
const babble = await load("src/game/babble.ts", "babble.mjs");
const gest = await load("src/game/world3d/talkGesture.ts", "talkGesture.mjs");
const amb = await load("src/game/ambientTalk.ts", "ambientTalk.mjs");
const rules = await load("src/game/world3d/folkRules.ts", "folkRules.mjs");

test("babble voices: kids highest, women high, men mostly medium (not all deep)", () => {
  const men = [], kids = [], women = [];
  for (let i = 0; i < 300; i++) {
    men.push(babble.npcVoice("m" + i, {}).pitch);
    kids.push(babble.npcVoice("k" + i, { kid: true }).pitch);
    women.push(babble.npcVoice("w" + i, { fem: true }).pitch);
  }
  assert.ok(Math.min(...kids) > Math.max(...men));
  assert.ok(Math.min(...women) > 1.0);
  const medium = men.filter((p) => p >= 0.92).length / men.length;
  assert.ok(medium > 0.55, `most men medium (${medium})`);
  assert.ok(Math.min(...men) >= 0.79);
  assert.deepEqual(babble.npcVoice("gus", {}), babble.npcVoice("gus", {}));
});

test("every babble slot exists for each voice type and mood (null until picked)", () => {
  for (const v of ["kid", "man", "woman"]) for (const m of babble.MOODS) assert.ok(m in babble.BABBLE_CLIPS[v]);
  // Run 455: Payton's round 12 mumbles fill the slots.
  assert.equal(babble.babbleClip("kid", "happy"), "villager-mumble-kid-1");
});

test("moods: tags win, words guess the rest", () => {
  babble.tagMood("Hello there.", "grumble");
  assert.equal(babble.moodOf("Hello there."), "grumble");
  assert.equal(babble.moodOf("Help me!"), "scared");
  assert.equal(babble.moodOf("Hmph. Kids these days."), "grumble");
  assert.equal(babble.moodOf("Yawn... so sleepy."), "sleepy");
  assert.equal(babble.moodOf("The mill is by the brook."), "neutral");
});

test("a new line always gets a different pose than the last", () => {
  const lines = ["Hi there!", "The mill is by the brook.", "The mill is by the brook, again.", "Hmm, is it?", "Bah!", "Thanks!", "Okay."];
  let prev = null;
  for (let i = 0; i < lines.length; i++) {
    const k = gest.nextGesture(lines[i], null, prev, i === 0);
    if (prev) assert.notEqual(k, prev);
    prev = k;
  }
  assert.equal(gest.nextGesture("Hello, friend!", null, null, true), "wave");
  for (const k of ["wave", "shrug", "hip", "nod", "cross", "scratch"]) {
    const p = gest.talkPose(k, 1, 0);
    for (const v of [...p.rArm, ...p.lArm, ...p.rFore, ...p.lFore, ...p.head]) assert.ok(Number.isFinite(v));
  }
});

test("overhead snippets are short, cycle, and stay kid-friendly", () => {
  for (const [id, list] of Object.entries(amb.AMBIENT)) {
    for (const s of list) {
      assert.ok(s.text.length <= 42, `${id}: "${s.text}" too long for over-head words`);
      assert.ok(babble.MOODS.includes(s.mood));
    }
    const a = amb.nextSnip(id, -1), b = amb.nextSnip(id, a.i);
    if (list.length > 1) assert.notEqual(a.i, b.i);
  }
  assert.ok(amb.AMBIENT.dot.some((s) => s.text === "Ghosts aren't real!"));
  assert.ok(amb.MAX_SHOWN <= 4);
});

test("flee: two foes swapping 'nearest' does not flip the run direction", () => {
  const home = { x: 0, z: 0 };
  const a = rules.fleeDirMulti(0, 0, [{ x: 2, z: 0.1 }, { x: 2, z: -0.1 }], home);
  const b = rules.fleeDirMulti(0, 0, [{ x: 2, z: -0.1 }, { x: 2, z: 0.1 }], home);
  assert.ok(a.x < -0.9 && b.x < -0.9);
  assert.ok(Math.abs(a.x - b.x) < 1e-9 && Math.abs(a.z - b.z) < 1e-9);
  assert.equal(rules.fleeDirMulti(0, 0, [{ x: 40, z: 0 }], home), null);
  const v = { x: 0, z: 0 };
  rules.easeVel(v, 4, 0, 5, 0.016);
  assert.ok(v.x > 0 && v.x < 1);
});
