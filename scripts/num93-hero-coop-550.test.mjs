// NUM-93 Run 550 HERO_COOP (Kal t1486u-t1515u): P2 real hero rig, eye shapes, skin-painted blush/freckles, sculpted hair,
// plain look, leg height, head lock, strap, no charge dim, split sky per camera, smooth rivers, no leash, stamina distance,
// top/bottom split.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import ts from "typescript";

const root = new URL("..", import.meta.url).pathname;
const src = (p) => readFileSync(root + p, "utf8");
const dir = mkdtempSync(join(tmpdir(), "num93-"));
for (const name of ["looks", "saveRules"]) {
  const out = ts.transpileModule(src(`src/game/${name}.ts`), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
  writeFileSync(join(dir, `${name}.mjs`), out.replace(/from "\.\/looks"/g, 'from "./looks.mjs"'));
}
const looks = await import(pathToFileURL(join(dir, "looks.mjs")).href);
const rules = await import(pathToFileURL(join(dir, "saveRules.mjs")).href);
const hp = src("src/game/world3d/people/heroProposal.tsx");

test("leg height: subtle 0.90-1.10 range, saved and clamped, slider is a real range input", () => {
  assert.equal(looks.BOY_LOOK.legH, 1);
  assert.equal(rules.normalizeLook({ legH: 1.07 }, "boy").legH, 1.07);
  assert.equal(rules.normalizeLook({ legH: 3 }, "girl").legH, 1.1);
  assert.equal(rules.normalizeLook({ legH: 0.2 }, "boy").legH, 0.9);
  assert.equal(rules.normalizeLook({}, "boy").legH, 1);
  const ui = src("src/game/screens/CharacterCustomizer.tsx");
  assert.match(ui, /type="range"/);
  assert.match(ui, /data-testid="leg-height"/);
  assert.match(hp, /lg\.scale\.set\(1, legH, 1\)/);
  assert.match(hp, /P\.waist\.y \+ legLift/);
});

test("eye shapes: scale on a parent group (blink cannot wipe it) and four distinct shapes", () => {
  assert.match(hp, /<group scale=\{\[eyeScale\[0\], eyeScale\[1\], 1\]\}>\s*<mesh ref=\{F\.eye\[k\]\}/);
  assert.match(hp, /sharp: \[1, 1\]/);
  for (const s of ["wide", "narrow", "round"]) assert.match(hp, new RegExp(`shape === "${s}"`));
});

test("blush and freckles are painted into the head skin map, no floating decals", () => {
  assert.match(hp, /faceSkinMap\(blush, freckles, blushHex\)/);
  assert.match(hp, /material=\{lk && \(lk\.freckles \|\| lk\.blushOn\) \? faceSkinMat\(/);
  assert.doesNotMatch(hp, /<FaceMarks /);
});

test("hair: parted spikes untouched, every other style sculpted with bangs", () => {
  assert.match(hp, /const ownHair = !lk \|\| lk\.hairStyle === "parted";/);
  for (const id of [...looks.BOY_HAIRS, ...looks.GIRL_HAIRS].map((h) => h.id).filter((id) => id !== "parted")) assert.match(hp, new RegExp(`case "${id}"`), id);
});

test("plain look: customizer, title and Player 2 never wear saved outfit, mask or crown", () => {
  assert.match(src("src/game/world3d/people/heroOutfitKit.tsx"), /if \(plainLook\) return "";/);
  assert.match(src("src/game/world3d/secretSkullMask.tsx"), /!plainLook &&/);
  assert.match(src("src/game/screens/TitlePeak.tsx"), /<N64Hero preview \/>/);
  assert.match(src("src/game/screens/TitlePeak.tsx"), /title-storybook-wash/);
});

test("head lock, strap over the bib, P2 real hero rig, solid players, no leash", () => {
  assert.match(hp, /nhHeadMount/);
  // NUM-178: the bib, pocket and satchel strap moved in to hug the new shirt; the strap still rides over them.
  const strap = hp.match(/const strap = sweep\(\[\s*V\(0\.12, 1\.24, [-\d.]+\), V\(0\.05, 1\.12, ([-\d.]+)\), V\(-0\.07, 0\.98, ([-\d.]+)\)/);
  const pocket = hp.match(/const bibPocket = sweep\(\s*\[\s*V\(0, 1\.12, ([-\d.]+)\)/);
  const bib = hp.match(/const bib = sweep\(\s*\[([^\]]+)\]/);
  assert.ok(strap && pocket && bib);
  const bibPoints = [...bib[1].matchAll(/V\(0, ([-\d.]+), ([-\d.]+)\)/g)].map((m) => [Number(m[1]), Number(m[2])]);
  const upper = bibPoints.find(([y]) => y <= 0.98 && Math.abs(y - 0.96) < 0.001);
  const above = bibPoints.find(([y]) => y === 1.06);
  assert.ok(upper && above);
  const bibZ = upper[1] + (above[1] - upper[1]) * (0.98 - upper[0]) / (above[0] - upper[0]);
  assert.ok(Number(strap[1]) <= Number(pocket[1]) + 1e-6, "strap stays in front of the bib pocket");
  assert.ok(Number(strap[2]) <= bibZ - 0.015, "strap stays in front of the bib");
  const cb = src("src/game/world3d/coopBuddy.tsx");
  assert.match(cb, /<Humanoid look=\{humanLook\} hero moodId="hero" \/>/);
  assert.match(cb, /playerId: "p2"/);
  assert.doesNotMatch(cb, /leash\(/);
  assert.match(cb, /needsResync\(splitCoop\.room, key, p1, splitCoop\.p2, Infinity\)/);
  assert.match(cb, /P2_BUMP_R/);
  assert.match(hp, /const live = puppet \? PUPPET_LIVE : liveOf\(\);/);
});

test("no spin-charge dim, per-camera split sky, stamina distance, top/bottom split, smooth rivers", () => {
  assert.match(src("src/game/world3d/spinGlow.tsx"), /export function SpinGlow\(\) \{\n[^\n]*\n  return null;/);
  assert.match(src("src/game/world3d/lush/sky.tsx"), /dome\.onBeforeRender = /);
  assert.match(src("src/game/world3d/staminaPlay.tsx"), /cam === cam2 && far \? 0/);
  assert.match(src("src/game/world3d/splitCoopRules.ts"), /return "stack";/);
  const w = src("src/game/world3d/lush/water.tsx");
  assert.match(w, /export function smoothRiverY/);
  assert.match(w, /const ey = y - 0\.12 \* \(1 - nearJoin\);/);
  assert.match(w, /const nearJoin = meetGorge && p\.x > 40 && p\.x < 90 \? 1 - gorgeJoinEase\(7\.5, 14, Math\.abs\(p\.z \+ 289\)\) : 0;/);
});

test("bow crosshair centres in P1's top half during the top / bottom split (Kal t1519u)", () => {
  const s = src("src/game/components/BowCrosshair.tsx");
  assert.match(s, /import \{ splitCoop \} from "\.\.\/world3d\/splitCoop";/);
  assert.match(s, /const half = splitCoop\.on && splitCoop\.layout === "stack";/);
  assert.match(s, /r\.style\.bottom = half \? "50%" : "0px";/);
});
