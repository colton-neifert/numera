
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { createHash } from "node:crypto";
import ts from "typescript";

const read = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");
const js = ts.transpileModule(read("src/game/hitSounds.ts"), {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 },
}).outputText;
const h = await import("data:text/javascript;base64," + Buffer.from(js).toString("base64"));

test("NUM-177 field creatures and people thump; only armored field foes clang", () => {
  for (const k of ["plusling", "timesprout", "glyphite", "remainder", "nag", "rook", "emberbat", "bat", "flitwing", "villager", "guard", "person", "windfang"])
    assert.equal(h.fieldHitSound(k, "meadow"), "thump", k);
  for (const k of ["armoredfang", "stonefang", "leftover", "warden", "hollowknight"])
    assert.equal(h.fieldHitSound(k, "meadow"), "metal", k);
  for (const w of ["grove", "lake", "marsh", "crater", "grave", "ridge", "tower"])
    assert.equal(h.fieldHitSound("warden", w), "thump", w);
  for (const w of ["spire", "keep"]) assert.equal(h.fieldHitSound("warden", w), "metal", w);
});

test("NUM-177 soldiers clang on metal armor and metal shields only", () => {
  assert.equal(h.soldierHitSound("hollowknight", true), "metal");
  assert.equal(h.soldierHitSound("hollowknight", false), "metal");
  assert.equal(h.soldierHitSound("cinderjaw", true), "metal");
  assert.equal(h.soldierHitSound("cinderjaw", false), "thump");
  for (const k of ["rustback", "thornkin", "dunejackal", "frostmaw", "villager"])
    assert.equal(h.soldierHitSound(k), "thump", k);
  assert.equal(h.soldierGuardSound("rustback", "iron_shield"), "metal");
  assert.equal(h.soldierGuardSound("cinderjaw", "spiked_shield"), "metal");
  assert.equal(h.soldierGuardSound("hollowknight", "tower_shield"), "metal");
  assert.equal(h.soldierGuardSound("rustback", "wooden_shield"), "wood");
  assert.equal(h.soldierGuardSound("thornkin", "wooden_shield"), "wood");
  assert.equal(h.soldierGuardSound("frostmaw", "iron_shield"), "thump");
});

test("NUM-177 compendium armor clangs, while exposed bodies and natural guards do not", () => {
  for (const k of ["ironback", "gloomknight", "ironhulk"]) {
    assert.equal(h.compendiumHitSound(k, true), "metal", k);
    assert.equal(h.compendiumHitSound(k, false, true), "metal", k);
    assert.equal(h.compendiumHitSound(k, false, false), "thump", k);
  }
  for (const k of ["tuskrump", "flitwing", "grubgob", "shellbug", "hisslet", "hogbrute", "gullbrig"]) {
    assert.equal(h.compendiumHitSound(k, false), "thump", k);
    assert.equal(h.compendiumHitSound(k, true), "thump", k);
  }
  assert.equal(h.compendiumHitSound("rattlebones", true), "wood");
  assert.equal(h.compendiumHitSound("rattlebones", false), "thump");
  assert.equal(h.compendiumHitSound("stonesentry", true), "stone");
});

test("NUM-177 body hits vary distinct recorded clips and heavy hits are louder and lower", () => {
  const hashes = new Set();
  for (const c of h.BODY_HIT_CLIPS) {
    const u = new URL("../public/game/sfx/" + c + ".mp3", import.meta.url);
    assert.ok(existsSync(u), c);
    hashes.add(createHash("sha256").update(readFileSync(u)).digest("hex"));
  }
  assert.equal(hashes.size, 4);
  let prev = "";
  for (let i = 0; i < 100; i++) {
    const heavy = i % 2 === 1;
    const p = h.pickBodyHit(heavy);
    assert.ok(h.BODY_HIT_CLIPS.includes(p.clip));
    assert.notEqual(p.clip, prev);
    prev = p.clip;
    const base = heavy ? h.BODY_HIT_RATE.heavy : h.BODY_HIT_RATE.normal;
    assert.ok(p.rate >= base * 0.96 && p.rate <= base * 1.04);
  }
  assert.ok(h.BODY_HIT_VOLUME.heavy > h.BODY_HIT_VOLUME.normal * 1.5);
  assert.ok(h.BODY_HIT_RATE.heavy < h.BODY_HIT_RATE.normal);
});

test("NUM-177 combat paths use body hits without the metallic sparkle layer", () => {
  const wc = read("src/game/world3d/WorldCanvas.tsx");
  const sol = read("src/game/world3d/soldiers/Soldiers.tsx");
  const cf = read("src/game/world3d/compendium/CompendiumFoes.tsx");
  const au = read("src/game/audio.ts");
  assert.match(wc, /foeHitSfx\(fieldHitSound\(kind, worldId\), heavySound\)/);
  assert.equal((wc.match(/sfx\.foeGuard\(fieldHitSound\(spot\.kind, worldId\)\)/g) ?? []).length, 2);
  assert.match(sol, /foeHitSfx\(soldierHitSound\(s\.kind, e\.front \?\? true\)/);
  assert.match(cf, /foeHitSfx\(compendiumHitSound\(f\.sp, false/);
  assert.match(cf, /sfx\.foeGuard\(compendiumHitSound\(f\.sp, true\)\)/);
  for (const s of [wc, sol, cf, au]) assert.ok(!s.includes("sparkHitSfx("));
  assert.ok(!au.includes("V.swordImpact("));
});
