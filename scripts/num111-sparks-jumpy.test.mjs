// NUM-111 (Kal, Dec 21): bigger, sparkier hit sparks + sparkle / boing SFX + jumpy Thornkin, wizards and critters.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { SPARK_BURSTS, SPARK_BURSTS_499, SPARK_ARC_GRAVITY, starScale } from "../src/game/world3d/sparkLook.ts";
import ts from "typescript";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
const dir = mkdtempSync(join(tmpdir(), "num111-"));
const out = (f) => ts.transpileModule(readFileSync(new URL("../" + f, import.meta.url), "utf8"), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } }).outputText.replace(/from "\.\/(\w+)"/g, 'from "./$1.mjs"');
writeFileSync(join(dir, "foeDefs.mjs"), out("src/game/world3d/compendium/foeDefs.ts"));
writeFileSync(join(dir, "foeBrain.mjs"), out("src/game/world3d/compendium/foeBrain.ts"));
const { makeFoe, stepFoe, isWizard } = await import(pathToFileURL(join(dir, "foeBrain.mjs")).href);

const read = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");

test("spark bursts are much bigger than Run 499, heavy is the biggest, shields keep their order", () => {
  for (const k of ["hit", "woodShield", "metalShield"]) {
    assert.ok(SPARK_BURSTS[k].count > SPARK_BURSTS_499[k].count, k + " more streaks");
    assert.ok(SPARK_BURSTS[k].len > SPARK_BURSTS_499[k].len, k + " longer streaks");
    assert.ok(SPARK_BURSTS[k].bright > SPARK_BURSTS_499[k].bright, k + " brighter");
    assert.ok(SPARK_BURSTS[k].star > 0, k + " has an impact star");
  }
  assert.ok(SPARK_BURSTS.heavy.count >= SPARK_BURSTS.metalShield.count);
  assert.ok(SPARK_BURSTS.heavy.star > SPARK_BURSTS.hit.star);
  assert.ok(SPARK_BURSTS.woodShield.count < SPARK_BURSTS.hit.count);
  assert.ok(SPARK_ARC_GRAVITY > 0, "sparks arc down");
  assert.ok(starScale(0.25) > starScale(0) && starScale(1) === 0, "star pops then snaps away");
});

test("sparkAt uses heavy bursts on request and spawns the impact star; pooled", () => {
  const fx = read("src/game/world3d/fx.tsx");
  const fn = fx.slice(fx.indexOf("export function sparkAt"), fx.indexOf("export function crackAt"));
  assert.ok(fn.includes('if (style === "hit" && n >= 20) style = "heavy";'));
  assert.ok(fn.includes("t.kind = 1;"));
  assert.ok(!/new THREE\./.test(fn), "no allocations");
  const sol = read("src/game/world3d/soldiers/Soldiers.tsx");
  assert.ok(sol.includes('heavy ? "heavy" : "hit"'), "soldiers: strong / finishing / arrow hits burst heavy");
  assert.ok(sol.includes("shotIds.has(s.id)"), "soldiers: arrow hits tracked");
  const wc = read("src/game/world3d/WorldCanvas.tsx");
  assert.ok(wc.includes('heavy ? "heavy" : "hit"'), "field foes: heavy burst");
  const cf = read("src/game/world3d/compendium/CompendiumFoes.tsx");
  assert.ok(cf.includes('heavy ? "heavy" : "hit"'), "compendium foes: spark burst on hits incl. arrows");
});

test("NUM-111 SFX clips exist and are wired with fallbacks", () => {
  for (const n of ["spark-hit-111", "spark-heavy-111", "hop-boing-111"]) assert.ok(existsSync(new URL("../public/game/sfx/" + n + ".mp3", import.meta.url)), n);
  const au = read("src/game/audio.ts");
  assert.ok(au.includes("export function foeHitSfx"));
  assert.ok(au.includes("export function hopBoingSfx"));
  assert.ok(au.includes('playClip(buf ? name : fallback'), "falls back if a clip fails to load");
  assert.ok(read("src/game/world3d/soldiers/Soldiers.tsx").includes("foeHitSfx(soldierHitSound("));
  assert.ok(read("src/game/world3d/WorldCanvas.tsx").includes("foeHitSfx(fieldHitSound("));
  for (const p of ["src/game/world3d/soldiers/Soldiers.tsx", "src/game/world3d/compendium/CompendiumFoes.tsx", "src/game/world3d/fieldLife.tsx", "src/game/world3d/darkWoods.tsx"])
    assert.ok(read(p).includes("hopBoingSfx("), p + " plays the hop boing");
});

test("Thornkin: startled hop on first sight, excited combat hops; others unchanged", () => {
  const brain = read("src/game/world3d/soldiers/soldierBrain.ts");
  assert.ok(brain.includes('s.kind === "thornkin" && !called && s.st === "chase"'), "startled hop");
  assert.ok(brain.includes('s.kind === "thornkin" && hero.alive && s.hopCd <= 0'), "combat hops");
  assert.ok(read("src/game/world3d/soldiers/Soldiers.tsx").includes('s.kind === "thornkin" && moving > 0'), "bouncy while moving");
});

test("wizards hop while moving and dodge-hop between casts; other archers do not", () => {
  assert.ok(isWizard("hexrobe") && isWizard("duskmage") && !isWizard("tidemage"));
  const hero = { x: 0, z: 0, y: 0, shieldBlocks: false, slash: null, shot: false, power: 0 };
  for (const sp of ["hexrobe", "duskmage"]) {
    const f = makeFoe("w", sp, 0, 8, 3);
    let hops = 0, maxY = 0, dodge = false, sawRecover = false;
    for (let i = 0; i < 60 * 14; i++) {
      const ev = stepFoe(f, 1 / 60, hero, null);
      hops += ev.filter((e) => e.k === "hop").length;
      maxY = Math.max(maxY, f.y);
      if (f.st === "recover") sawRecover = true;
      if (sawRecover && (f.hopT ?? 0) > 0 && f.st !== "attack") dodge = true;
      assert.ok(Number.isFinite(f.x) && Number.isFinite(f.y));
    }
    assert.ok(hops >= 3, sp + " hops often: " + hops);
    assert.ok(maxY > 0.5, sp + " hops up: " + maxY);
    assert.ok(dodge, sp + " dodge hops between casts");
  }
  const t = makeFoe("t", "tidemage", 0, 8, 3);
  let th = 0;
  for (let i = 0; i < 60 * 10; i++) th += stepFoe(t, 1 / 60, hero, null).filter((e) => e.k === "hop").length;
  assert.equal(th, 0);
  assert.ok(!isWizard(t.sp));
});

test("critters hop higher", () => {
  assert.ok(read("src/game/world3d/fieldLife.tsx").includes("s.mode === \"flee\" ? 0.48 : 0.34"));
  assert.ok(read("src/game/world3d/darkWoods.tsx").includes("hop * 0.36"));
});
