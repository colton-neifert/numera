// NUM-131: Same-screen Player 2 is a real second player using Player 1's real Hero (<Humanoid hero />),
// fed Player 2's own movement and save profile while it animates, with real new-game saves and no fake look fallback.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";

const root = new URL("..", import.meta.url).pathname;
const src = (p) => readFileSync(root + p, "utf8");

test("NUM-131: coopBuddy draws Player 2 with the real Hero (<Humanoid hero />), no puppet mode or fake look fallback", () => {
  const cb = src("src/game/world3d/coopBuddy.tsx");
  assert.ok(cb.includes('<Humanoid look={humanLook} hero moodId="hero" />'), "P2 must render the real Hero");
  assert.ok(cb.includes("<P2LiveSwapIn"), "P2 must swap its own state into live before Hero animates");
  assert.ok(cb.includes("<P2LiveSwapOut"), "P2 must restore P1 live immediately after Hero animates");
  assert.ok(cb.includes('playerId: "p2"'), "P2 HeroLookCtx must identify playerId as p2");
  assert.ok(cb.includes("if (!prof) return null;"), "CoopP2 must not render without a real profile");
  assert.ok(!cb.includes("HeroProposalRig refs="), "coopBuddy must not mount HeroProposalRig directly in puppet mode");
  assert.ok(!cb.includes("BuddyModel"), "coopBuddy must not keep fake BuddyModel");
  assert.ok(!cb.includes("s.p2Look"), "coopBuddy must not fall back to fake p2Look customizer");

  const hp = src("src/game/world3d/people/heroProposal.tsx");
  assert.ok(hp.includes('lookCtx?.playerId === "p2"'), "HeroProposalRig must recognize real P2 via HeroLookCtx");
  assert.ok(hp.includes("newHeroFace()"), "Real P2 must step its own independent HeroFaceState");

  assert.ok(src("src/game/world3d/HeldGear.tsx").includes("ctx?.questsOverride"), "HeldGear must read P2 questsOverride");
  assert.ok(src("src/game/world3d/flipperModel.tsx").includes("ctx?.questsOverride"), "HeroFlippers must read P2 questsOverride");
  assert.ok(src("src/game/world3d/secretSkullMask.tsx").includes("ctx?.questsOverride"), "SecretSkullMask must read P2 questsOverride");
  assert.ok(src("src/game/world3d/lakeTreasureArt.tsx").includes("ctx?.questsOverride"), "HeroCrown must read P2 questsOverride");
  assert.ok(src("src/game/world3d/kiteGlider.tsx").includes('ctx?.playerId === "p2"'), "KiteGlider must not leak P1 glider onto P2");
});

const probe = String.raw`
const mem = new Map();
globalThis.localStorage = {
  getItem: (k) => (mem.has(k) ? mem.get(k) : null),
  setItem: (k, v) => { mem.set(k, String(v)); },
  removeItem: (k) => { mem.delete(k); },
};
globalThis.window = { location: { search: "" }, localStorage: globalThis.localStorage, addEventListener() {} };
console.warn = () => {};

import assert from "node:assert/strict";
const S = await import("./src/game/saves.ts");
const SC = await import("./src/game/world3d/splitCoop.ts");
const R = await import("./src/game/world3d/splitCoopRules.ts");
const P = await import("./src/game/world3d/partnerTagRules.ts");
const B = await import("./src/game/world3d/p2LiveBridge.ts");
const G = await import("./src/game/heroGear.ts");
const L = await import("./src/game/world3d/live.ts");

// 1. Saves created in the picker start like a real new game (emptySave)
const created = S.createP2SaveSlot(1, "Kalmar", "boy", { tunic: "#3a7ab8", hair: "#6b4423" });
assert.equal(created.empty, false);
const fresh = S.emptySave("Kalmar");
assert.equal(created.data.hasSword, fresh.hasSword, "new P2 save has no starter sword");
assert.equal(created.data.hasShield, fresh.hasShield, "new P2 save has no starter shield");
assert.equal(created.data.hasBow, fresh.hasBow, "new P2 save has no starter bow");
assert.equal(created.data.hasBombs, fresh.hasBombs, "new P2 save has no starter bombs");
assert.equal(created.data.arrows, fresh.arrows, "new P2 save has 0 arrows");
assert.equal(created.data.holding, fresh.holding, "new P2 save starts empty-handed");
assert.equal(created.data.apples, fresh.apples, "new P2 save has no starter apples");
assert.equal(created.data.mushrooms, fresh.mushrooms, "new P2 save has no starter mushrooms");
assert.equal(created.data.coins, fresh.coins, "new P2 save matches emptySave coins");

// 2. Do not start 2-player without a real profile
SC.setSplitScreen(false);
assert.equal(SC.splitCoop.on, false);
assert.equal(SC.splitCoop.p2Profile, null);
SC.setSplitScreen(true);
assert.equal(SC.splitCoop.on, false, "setSplitScreen(true) without profile must refuse to start 2P");
const p2Prof = P.profileFromSaveData(1, created.data);
SC.setSplitScreen(true, p2Prof);
assert.equal(SC.splitCoop.on, true, "setSplitScreen(true, realProfile) starts 2P");
assert.equal(SC.splitCoop.p2Profile?.heroName, "Kalmar");
SC.setSplitScreen(false);
assert.equal(SC.splitCoop.on, false);
assert.equal(SC.splitCoop.p2Profile, null, "turning off 2P clears p2Profile");

// 3. p2LiveBridge feeds P2 movement & save into live, neutralizes P1 actions, and restores P1 exactly
// Start from the real shared live object (every field present) with distinctive P1 values on top.
const p1Live = Object.assign(structuredClone(L.live), {
  x: 10, y: 2, z: 20, yaw: 1.2, yawRate: 0.5,
  speed: 8.5, groundSpeed: 8.5, strafe: 0, sprinting: true, sprintBoost: true,
  grounded: true, airVy: 0, jumpStretch: 0, landSquash: 0, rolling: false, swim: false,
  under: false, crouch: false, winded: false,
  hasSword: true, hasShield: true, holding: "sword", blade: "fire", itemsAway: false,
  swinging: true, swingKind: 2, swingU: 0.6, combo: 2, heavySeed: 1,
  shieldUp: true, shieldKneel: false, shieldTilt: 0, bombCarry: false, bombWind: 0, bombFollow: 0,
  hurtT: 0, knock: 0, heroFlash: 0,
  mounted: true, rideKind: "horse", climbing: "cliff", gliding: true, ocarina: true, sit: true,
  chestOpen: { id: "c1" }, talking: true,
  footPhase: 3.14, swimPhase: 1.5, hemLag: 0.4, hairLag: 0.3, blinkN: 7,
});
const p1Before = structuredClone(p1Live);
const scratch = B.createP2AnimScratch();
const p2State = { ...R.freshP2(-5, 1, 8, 0.5), speed: 6.2, grounded: false, vy: 4.5, swim: false, swingT: 0.12, combo: 1 };

// Empty-handed new P2 profile holds "none" and does not swing sword
const snap1 = B.applyP2ToLive(p1Live, p2State, p2Prof, scratch, { bombHeld: false, yawRate: -0.2, jumpStretch: 0.8, hurtT: 0 });
assert.equal(p1Live.x, -5);
assert.equal(p1Live.speed, 6.2);
assert.equal(p1Live.groundSpeed, 6.2);
assert.equal(p1Live.grounded, false);
assert.equal(p1Live.airVy, 4.5);
assert.equal(p1Live.hasSword, false, "new P2 profile has no sword");
assert.equal(p1Live.holding, "none", "new P2 profile holds none");
assert.equal(p1Live.swinging, false, "empty-handed P2 does not swing a sword");
assert.equal(p1Live.mounted, false, "P1 riding does not leak to P2");
assert.equal(p1Live.climbing, null, "P1 climbing does not leak to P2");
assert.equal(p1Live.gliding, false, "P1 gliding does not leak to P2");
assert.equal(p1Live.ocarina, false, "P1 harp does not leak to P2");
assert.equal(p1Live.chestOpen, null, "P1 chest opening does not leak to P2");

// Simulate Hero animation updating scratch fields for P2
p1Live.footPhase = 1.25;
p1Live.hairLag = 0.77;
B.restoreP1Live(p1Live, snap1, scratch);
assert.deepEqual(p1Live, p1Before, "P1 live state must be restored bit-for-bit after P2 animates");
assert.equal(scratch.footPhase, 1.25, "P2 footPhase persists in scratch");
assert.equal(scratch.hairLag, 0.77, "P2 hairLag persists in scratch");

// Armed P2 profile with equipped melee gear shows gear sword & swings
const armedData = { ...created.data, hasSword: true, hasShield: true, holding: "sword", quests: {} };
G.addGear(armedData.quests, "giant_glowing_sword", 1);
G.setEquipped(armedData.quests, "melee", "giant_glowing_sword");
const armedProf = P.profileFromSaveData(2, armedData);
const held = B.p2HeldState(armedProf, false, 0.12);
assert.equal(held.hasSword, true);
assert.equal(held.holding, "sword");
assert.equal(held.bladeMode, "gear");
const snap2 = B.applyP2ToLive(p1Live, p2State, armedProf, scratch, { bombHeld: false, yawRate: 0, jumpStretch: 0, hurtT: 0 });
assert.equal(p1Live.swinging, true);
assert.equal(p1Live.swingKind, 1);
assert.equal(p1Live.footPhase, 1.25, "P2 scratch restored on next frame");
B.restoreP1Live(p1Live, snap2, scratch);
assert.deepEqual(p1Live, p1Before);

console.log("NUM-131 probe passed");
`;

test("NUM-131: real new-game P2 saves, real-profile-only 2P start, and p2LiveBridge round-trip", () => {
  // Self-contained TS loader (committed scripts/_tsregister.mjs can't compile parameter properties, and
  // _tsxregister.mjs stubs the real store): resolves extensionless .ts/.tsx and "@/" -> src/, keeps the real store.
  const loaderHooks = String.raw`
export async function resolve(spec, ctx, next) {
  if (spec.startsWith("@/")) {
    const base = new URL(ROOT + spec.slice(2));
    const p = fileURLToPath(base);
    for (const ext of ["", ".ts", ".tsx", ".js", "/index.ts"]) {
      if (existsSync(p + ext) && /\.[jt]sx?$/.test(p + ext)) return next(base.href + ext, ctx);
    }
  }
  if ((spec.startsWith(".") || spec.startsWith("/")) && ctx.parentURL?.startsWith("file:")) {
    const base = new URL(spec, ctx.parentURL);
    const p = fileURLToPath(base);
    for (const ext of ["", ".ts", ".tsx", "/index.ts"]) {
      if (/\.(ts|tsx)$/.test(p + ext) && existsSync(p + ext)) return next(base.href + ext, ctx);
    }
  }
  return next(spec, ctx);
}
export async function load(url, ctx, next) {
  if (url.startsWith("file:") && /\.tsx?$/.test(url)) {
    const s = readFileSync(fileURLToPath(url), "utf8");
    const out = ts.transpileModule(s, { fileName: fileURLToPath(url), compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX } });
    return { format: "module", source: out.outputText, shortCircuit: true };
  }
  return next(url, ctx);
}
`;
  const tsUrl = new URL("../node_modules/typescript/lib/typescript.js", import.meta.url).href;
  const srcRoot = new URL("../src/", import.meta.url).href;
  const loader =
    'import { existsSync, readFileSync } from "node:fs";\n' +
    'import { fileURLToPath } from "node:url";\n' +
    `import ts from ${JSON.stringify(tsUrl)};\n` +
    `const ROOT = ${JSON.stringify(srcRoot)};\n` +
    loaderHooks;
  const registerSrc = `import { register } from "node:module"; register(${JSON.stringify("data:text/javascript," + encodeURIComponent(loader))}, import.meta.url);`;
  const out = execFileSync(process.execPath, ["--import", "data:text/javascript," + encodeURIComponent(registerSrc), "--input-type=module", "-e", probe], {
    cwd: root,
    encoding: "utf8",
  });
  assert.match(out, /NUM-131 probe passed/);
});
