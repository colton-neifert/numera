// NUM-45 Run 547 CHARACTER CUSTOMIZER: Boy/Girl, 5 boy + 5 girl 3D hair shapes, hair colours, 4 eye shapes, eye
// colours, freckles, blush, tunic colours, normalizeLook on old saves, and Player 2's distinct default look.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import ts from "typescript";

const dir = mkdtempSync(join(tmpdir(), "customizer-547-"));
for (const name of ["looks", "saveRules"]) {
  const src = readFileSync(new URL(`../src/game/${name}.ts`, import.meta.url), "utf8");
  const out = ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
  writeFileSync(join(dir, `${name}.mjs`), out.replace(/from "\.\/looks"/g, 'from "./looks.mjs"'));
}
const looks = await import(pathToFileURL(join(dir, "looks.mjs")).href);
const rules = await import(pathToFileURL(join(dir, "saveRules.mjs")).href);
const root = new URL("..", import.meta.url).pathname;
const src = (p) => readFileSync(root + p, "utf8");
const HEX = /^#[0-9a-f]{6}$/i;

test("customizer: 5 boy + 5 girl hair shapes, all real distinct styles known to the save rules", () => {
  assert.equal(looks.BOY_HAIRS.length, 5);
  assert.equal(looks.GIRL_HAIRS.length, 5);
  assert.equal(looks.hairsFor("boy"), looks.BOY_HAIRS);
  assert.equal(looks.hairsFor("girl"), looks.GIRL_HAIRS);
  const ids = [...looks.BOY_HAIRS, ...looks.GIRL_HAIRS].map((h) => h.id);
  assert.equal(new Set(ids).size, ids.length, "each shape is its own style");
  for (const id of ids) assert.ok(looks.HAIR_STYLES.some((h) => h.id === id), id);
  for (const g of ["boy", "girl"]) for (const h of looks.hairsFor(g)) assert.equal(rules.normalizeLook({ hairStyle: h.id }, g).hairStyle, h.id);
  // the new shapes are rendered as their own 3D geometry on the hero
  // Run 547: the hero hair shapes moved to their own module so the new hero rig can use them.
  const heroes = src("src/game/world3d/heroHairStyles.tsx");
  assert.match(src("src/game/world3d/heroes.tsx"), /export \{ HeroPartedHair, HeroHair, BoyHair, GirlHair, HeroStyleHair \} from "\.\/heroHairStyles";/);
  assert.match(src("src/game/world3d/people/heroProposal.tsx"), /import \{ HeroStyleHair \} from "\.\.\/heroHairStyles";/);
  for (const id of ["crop", "curly", "lowpony", "twins", "bob"]) assert.match(heroes, new RegExp(`style === "${id}"`));
  assert.match(heroes, /swept: "parted"/);
  assert.match(heroes, /style !== "swept"/);
  // NUM-93: the non-spike styles are now sculpted on his own head.
  assert.match(src("src/game/world3d/people/heroProposal.tsx"), /<StyleHair shell=\{H\.shell\} style=\{lk!\.hairStyle\}/);
});

test("customizer: 4 eye shapes, eye colours, hair colours, 8+ tunic colours, skin tones", () => {
  assert.equal(looks.HERO_EYE_SHAPES.length, 4);
  assert.deepEqual(looks.HERO_EYE_SHAPES.map((e) => e.name), ["Classic", "Bright", "Calm", "Sparkly"]);
  for (const e of looks.HERO_EYE_SHAPES) assert.equal(rules.normalizeLook({ eyeShape: e.id }, "boy").eyeShape, e.id);
  assert.ok(looks.CUSTOM_OPTS.eyes.length >= 6);
  assert.ok(looks.CUSTOM_OPTS.hair.length >= 6);
  assert.ok(looks.CUSTOM_OPTS.skin.length >= 5);
  assert.ok(looks.CUSTOM_OPTS.tunic.length >= 8);
  for (const k of ["hair", "eyes", "skin", "tunic"]) for (const o of looks.CUSTOM_OPTS[k]) assert.match(o.hex, HEX, o.name);
  const tunicNames = looks.CUSTOM_OPTS.tunic.map((o) => o.name.toLowerCase()).join(" ");
  for (const want of ["forest green", "royal blue", "crimson", "amber gold", "teal", "lavender", "rose", "charcoal"]) assert.ok(tunicNames.includes(want), want);
  const eyeNames = looks.CUSTOM_OPTS.eyes.map((o) => o.name.toLowerCase()).join(" ");
  for (const want of ["dark blue", "emerald", "warm brown", "hazel", "sky blue", "violet"]) assert.ok(eyeNames.includes(want), want);
  // defaults show as picked swatches
  assert.ok(looks.CUSTOM_OPTS.tunic.some((o) => o.hex === looks.BOY_LOOK.tunic));
  assert.ok(looks.CUSTOM_OPTS.hair.some((o) => o.hex === looks.BOY_LOOK.hair));
});

test("customizer: freckles and blush survive save round trips", () => {
  for (const g of ["boy", "girl"]) {
    const on = rules.normalizeLook({ freckles: true, blushOn: true }, g);
    assert.equal(on.freckles, true);
    assert.equal(on.blushOn, true);
    assert.deepEqual(rules.normalizeLook(JSON.parse(JSON.stringify(on)), g), on);
    const off = rules.normalizeLook({ freckles: false, blushOn: false }, g);
    assert.equal(off.freckles, false);
    assert.equal(off.blushOn, false);
  }
});

test("normalizeLook: saves from before the customizer load unchanged (freckles / blush off, old hair ids kept)", () => {
  const oldBoy = { hair: "#1a1410", skin: "#c48a62", eyes: "#3a6ab0", eyeShape: "wide", hairStyle: "spiky", tunic: "#a83c38", pants: "#2e5694" };
  const out = rules.normalizeLook(oldBoy, "boy");
  for (const [k, v] of Object.entries(oldBoy)) assert.equal(out[k], v, k);
  assert.equal(out.freckles, false);
  assert.equal(out.blushOn, false);
  const oldGirl = rules.normalizeLook({ hairStyle: "pony", eyeShape: "round" }, "girl");
  assert.equal(oldGirl.hairStyle, "pony");
  assert.equal(oldGirl.freckles, false);
  const fresh = rules.normalizeLook(null, "boy");
  assert.deepEqual(fresh, { ...looks.BOY_LOOK });
  assert.equal(rules.normalizeLook({ freckles: "yes", blushOn: 1 }, "girl").freckles, false);
  assert.equal(rules.normalizeLook({ hairStyle: "mohawk" }, "boy").hairStyle, looks.BOY_LOOK.hairStyle);
});

test("Player 2 defaults to a look distinct from Player 1, and is nudged apart when they would match", () => {
  const p2 = looks.P2_LOOK;
  assert.notEqual(p2.tunic, looks.BOY_LOOK.tunic);
  assert.notEqual(p2.hair, looks.BOY_LOOK.hair);
  assert.notEqual(p2.hairStyle, looks.BOY_LOOK.hairStyle);
  // P1 wearing P2's default: the default is nudged to another tunic
  const same = distinctSafe(looks.distinctP2Look({ ...p2 }, { ...p2 }));
  assert.notEqual(same.tunic.toLowerCase(), p2.tunic.toLowerCase());
  assert.notEqual(same.hair.toLowerCase(), p2.hair.toLowerCase());
  // already different: untouched
  assert.deepEqual(looks.distinctP2Look(looks.BOY_LOOK, { ...p2 }), { ...p2 });
  function distinctSafe(x) {
    return x;
  }
});

test("customizer wiring: New Game opens it, P2 has its own, the new hero rig wears the look, no debug hooks", () => {
  const title = src("src/game/screens/TitleScreen.tsx");
  assert.match(title, /setPhase\("look"\)/);
  assert.match(title, /<CharacterCustomizer/);
  assert.match(title, /startNew\(file, cleanName\(draft\), g, st\.heroGender === "girl" \? "girl" : "boy", st\.heroLook\)/);
  assert.match(src("src/game/components/SettingsPanel.tsx"), /data-testid="p2-look-open"/);
  assert.match(src("src/game/world3d/coopBuddy.tsx"), /<LookHead look=\{look\} girl=\{gender === "girl"\} \/>/);
  assert.match(src("src/game/world3d/actors.tsx"), /<HeroLookCtx\.Provider value=\{\{ look: ctxLook, gender, plainLook: Boolean\(preview\) \}\}>/);
  const kit = src("src/game/world3d/people/heroOutfitKit.tsx");
  assert.match(kit, /overalls: dye/);
  const canvas = src("src/game/screens/LookCanvas.tsx");
  assert.doesNotMatch(canvas, /__lookScene|DebugScene/);
  const ui = src("src/game/screens/CharacterCustomizer.tsx");
  for (const id of ["gender-pick", "hair-styles", "hair-colors", "eye-shapes", "eye-colors", "freckles-toggle", "blush-toggle", "tunic-colors", "skin-colors"]) assert.ok(ui.includes(`testid="${id}"`), id);
});
