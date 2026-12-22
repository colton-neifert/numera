// NUM-116: the hero's Reed Flute is replaced by a pluckable 3D Harp held at the chest, with a plucking right hand,
// per-teacher instrument sounds, and Harp names/icons in the UI.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";

const root = new URL("../", import.meta.url);
const read = (p) => readFileSync(new URL(p, root), "utf8");
const load = async (p) => {
  const js = ts.transpileModule(read(p), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } }).outputText;
  return import("data:text/javascript;base64," + Buffer.from(js).toString("base64"));
};

const hero = read("src/game/world3d/AuthoredHero.tsx");
const rig = read("src/game/world3d/people/heroProposal.tsx");
const actors = read("src/game/world3d/actors.tsx");
const audio = read("src/game/audio.ts");
const input = read("src/game/input.ts");

test("NUM-116: harpPluck records plucks, maps notes to strings and gives a quick flick envelope", async () => {
  const H = await load("src/game/harpPluck.ts");
  assert.equal(H.HARP_STRINGS, 6);
  assert.deepEqual(["A", "S", "D", "F", "G", "H"].map(H.stringForNote), [0, 1, 2, 3, 4, 5]);
  const s0 = H.harpPluck.seq;
  H.markHarpPluck("G");
  assert.equal(H.harpPluck.seq, s0 + 1);
  assert.equal(H.harpPluck.string, 4);
  const t0 = H.harpPluck.teacherSeq;
  H.markTeacherPluck("A");
  assert.equal(H.harpPluck.teacherSeq, t0 + 1);
  assert.equal(H.harpPluck.teacherString, 0);
  assert.equal(H.pluckFlick(-1), 0);
  assert.equal(H.pluckFlick(0.5), 0);
  assert.ok(H.pluckFlick(0.06) > 0.99, "peaks ~60 ms after the pluck");
  assert.ok(H.pluckFlick(0.2) > 0 && H.pluckFlick(0.2) < 0.5);
});

test("NUM-116: each song teacher plays their own instrument", async () => {
  const H = await load("src/game/harpPluck.ts");
  assert.equal(H.teacherInstrument("mira"), "harp");
  for (const t of ["nana", "willow", "hal"]) assert.equal(H.teacherInstrument(t), "ocarina");
  for (const t of ["tallow", "bram"]) assert.equal(H.teacherInstrument(t), "trumpet");
  assert.equal(H.teacherInstrument("someone"), "flute");
  assert.equal(H.teacherInstrument(null), "flute");
  const lesson = read("src/game/songLesson.ts");
  assert.match(lesson, /playTeacherNote\(NOTE_FREQ\[n\] \?\? 440, teacherInstrument\(L\.teacher\), n\)/);
  assert.match(audio, /export function playTeacherNote\(freq: number, inst: SongInstrument, note = ""\)/);
  assert.match(audio, /if \(inst === "harp"\) \{[\s\S]*?pluckHarp\(freq[\s\S]*?markTeacherPluck\(note\)/);
  assert.match(audio, /startOcarina\(freq, inst\)/);
  // actors use the same shared mapping for the teacher's instrument prop
  assert.match(actors, /import \{[^}]*teacherInstrument[^}]*\} from "\.\.\/harpPluck";/);
  assert.match(actors, /const songInst = teaching \? teacherInstrument\(moodId\) : null;/);
  assert.doesNotMatch(actors, /HARP_TEACHERS|OCARINA_TEACHERS|TRUMPET_TEACHERS/);
});

test("NUM-116: hero notes pluck the harp (sound + visible pluck) and stowing stops it", () => {
  assert.match(audio, /function pluckHarp\(/);
  assert.match(audio, /export function playHeroHarpNote\(freq: number, note = ""\) \{\s*pluckHarp\(freq\);\s*markHarpPluck\(note\);/);
  assert.match(audio, /export function stopHarp\(/);
  assert.equal((input.match(/playHeroHarpNote\(/g) || []).length, 2);
  assert.doesNotMatch(input, /startOcarina\(/);
  assert.match(audio, /NUM-116: the hero replays a finished song on the Harp/);
  for (const f of ["src/game/songLesson.ts", "src/game/songs.ts", "src/game/components/TouchPad.tsx"]) assert.match(read(f), /stopHarp\(\)/, f);
});

test("NUM-116: the 3D Harp rides the hero's chest anchor with six shimmering strings and floating notes", () => {
  assert.match(hero, /<group ref=\{refs\.chest\} name="heroChest">\s*\{\/\* NUM-116[\s\S]*?<HeroHarp ref=\{legacy\.flute\} \/>/);
  assert.match(hero, /function HeroHarp\(/);
  assert.doesNotMatch(hero, /function HeroFlute\(|name="heroFlute"/);
  assert.match(hero, /name="heroHarp"/);
  assert.match(hero, /export const HARP_STRING_X = \[[^\]]+\];/);
  assert.equal(hero.match(/export const HARP_STRING_X = \[([^\]]+)\];/)[1].split(",").length, 6);
  assert.match(hero, /plucked strings shimmer/);
  assert.match(hero, /floating notes popped by each pluck/);
});

test("NUM-116: chest mount puts the Harp at chest height, in front of the chest, clear of the chin (young & teen)", () => {
  assert.match(rig, /<group ref=\{mChest\} name="nhChestMount" position=\{\[0, backY, 0\]\} scale=\{1 \/ RIG_K\} \/>/);
  assert.match(rig, /const ch0 = refs\.chest\?\.current;/);
  assert.match(rig, /for \(const c of \[\.\.\.ch0\.children\]\) move\(c, mChest\.current\);/);
  const num = (re) => Number(hero.match(re)[1]);
  const pos = hero.match(/export const HARP_POS: \[number, number, number\] = \[([-\d.]+), ([-\d.]+), ([-\d.]+)\];/).slice(1).map(Number);
  const scale = num(/export const HARP_SCALE = ([\d.]+);/);
  const RIG_K = 1.2 / 1.1, RIG_Y = -0.04 - 0.165 / 1.1;
  const waistY = 0.84 * 0.932 + 0.04;
  const backY = (0.58 - (waistY * RIG_K + RIG_Y)) / RIG_K;
  const cy = waistY + backY + pos[1] / RIG_K; // harp centre, proposal units above the ground
  const cz = pos[2] / RIG_K;
  const top = cy + 0.37 * scale / RIG_K;
  const bottom = cy - 0.2 * scale / RIG_K;
  assert.ok(cy > 0.98 && cy < 1.1, "centre at chest height: " + cy);
  assert.ok(top < 1.2, "top of the harp stays below the chin / collar: " + top);
  assert.ok(bottom > 0.84, "base stays above the belt: " + bottom);
  // bib front is ~ -0.124 (proposal); the harp's back face is half its 0.07 depth behind the centre
  assert.ok(cz + (0.035 * scale) / RIG_K < -0.13, "harp sits in front of the chest: " + cz);
  assert.ok(cz > -0.34, "harp is held close, not floating far out: " + cz);
});

test("NUM-116: left hand steadies the harp frame, right hand plucks on every note", () => {
  assert.match(rig, /!ridingHorse && !playingHarp/);
  const i = rig.indexOf('mChest.current?.getObjectByName("heroHarp")');
  assert.ok(i > 0);
  const block = rig.slice(i, i + 2400);
  assert.match(block, /const flick = pluckFlick\(pluckAge\(harpPluck\.at\)\);/);
  assert.match(block, /const sx = HARP_STR_X\[harpPluck\.string\]/);
  assert.match(block, /_flG\.set\(HARP_HOLD_L\[0\]/);
  assert.match(block, /_flG\.set\(HARP_PLUCK_R\[0\] \+ sx \* [\d.]+ \+ flick \* [\d.]+/);
  assert.match(block, /solveTwoBone\(a, f, _flT/);
  // left fist closed on the frame, right hand open for plucking
  assert.match(rig, /const holdL = [^;]*\|\| \(playingHarp && !puppet\)/);
  assert.doesNotMatch(rig, /const holdR = [^;]*playingHarp/);
  assert.doesNotMatch(rig, /heroFlute|FLUTE_GRIP/);
});

test("NUM-116: harp-playing teachers visibly pluck on each demo note", () => {
  const i = actors.indexOf("const harpHold = () => {");
  assert.ok(i > 0);
  const block = actors.slice(i, i + 700);
  assert.match(block, /const u = pluckFlick\(pluckAge\(harpPluck\.teacherAt\)\);/);
  assert.doesNotMatch(block, /Math\.sin\(ft \* 2\.1\)/);
  assert.match(actors, /if \(harp\) harpHold\(\);/);
});

test("NUM-116: user-facing names and icons say Harp instead of Reed Flute", () => {
  assert.match(read("src/game/items.ts"), /title: "You got the Harp!"/);
  assert.match(read("src/game/components/Backpack.tsx"), /id: "flute",\s*name: "Harp",/);
  assert.match(read("src/game/components/SongStaff.tsx"), /: "Harp", sub: ""/);
  assert.match(read("src/game/screens/OverworldScreen.tsx"), /uppercase">Harp<\/p>/);
  assert.match(read("src/game/components/WeaponWheel.tsx"), /ocarina: "Harp",/);
  assert.match(read("src/game/components/ItemCluster.tsx"), /ocarina: "Harp",/);
  assert.match(read("src/game/components/ControlsPage.tsx"), /what: "Harp"/);
  assert.match(input, /noItem\("No harp yet\."\)/);
  const hint = read("src/game/hint.ts");
  assert.match(hint, /A harp sits in a chest near the shrine/);
  assert.match(hint, /song for the harp/);
  assert.match(read("src/game/askHint.ts"), /has\(q, "harp", "flute"/);
  const art = read("src/game/components/ItemArt.tsx");
  assert.match(art, /flute: \{\s*\/\/ NUM-116: the hero's Harp/);
  assert.match(read("src/game/components/itemIcons76.ts"), /NUM-116: the hero's Harp icon/);
  const aloft = read("src/game/world3d/getItemAloft.tsx");
  assert.match(aloft, /NUM-116: the pickup held aloft is the hero's Harp/);
  assert.match(aloft, /case "ocarina": return <AloftFlute \/>;/);
  for (const f of ["src/game/items.ts", "src/game/components/Backpack.tsx", "src/game/components/SongStaff.tsx", "src/game/screens/OverworldScreen.tsx", "src/game/hint.ts"])
    assert.doesNotMatch(read(f), /Reed Flute|reed flute/, f);
});
