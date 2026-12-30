// NUM-120: Real Player 2 Hero parity (HeroSword, HeroShield, SquareBomb, sprint, profile age/build),
// and overhead P2 diamond removed.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";

const root = new URL("..", import.meta.url).pathname;
const src = (p) => readFileSync(root + p, "utf8");

test("NUM-120 + NUM-131: P2 uses P1's exact real Hero (<Humanoid hero />), SquareBomb, slash arc & profile quests", () => {
  const cb = src("src/game/world3d/coopBuddy.tsx");
  assert.ok(cb.includes("<SquareBomb scale={1.0} />"), "P2 bomb must render P1's exact SquareBomb mesh");
  assert.ok(cb.includes('<Humanoid look={humanLook} hero moodId="hero" />'), "P2 must render P1's exact real Hero");
  assert.ok(cb.includes("<P2SlashArc />"), "P2 must render a sword slash arc");
  assert.ok(cb.includes("questsOverride: profile.quests"), "P2 must pass its own save quests to HeroLookCtx");
  assert.ok(cb.includes("puffAt("), "P2 sprint must kick up dust puffs like P1");

  const hp = src("src/game/world3d/people/heroProposal.tsx");
  assert.ok(hp.includes("lookCtx?.questsOverride"), "HeroProposalRig must honor P2's save questsOverride for age/build");
});

test("NUM-120: weird floating diamond above Player 2's head is completely removed", () => {
  const cb = src("src/game/world3d/coopBuddy.tsx");
  assert.ok(!cb.includes("refs.gem"), "No gem ref on Player 2");
  assert.ok(!cb.includes("P2_COLORS.gem"), "No P2_COLORS.gem material on Player 2");
  const nhStart = cb.indexOf('name="coopP2-nhRoot"');
  assert.ok(nhStart > 0, "coopP2-nhRoot must exist");
  const nhBlock = cb.slice(nhStart);
  assert.ok(!nhBlock.includes("octahedronGeometry"), "coopP2-nhRoot must not contain any overhead diamond/octahedron");
});

const probe = [
  'import assert from "node:assert/strict";',
  'const R = await import("./src/game/world3d/splitCoopRules.ts");',
  'const btn = (...idxs) => { const a = Array(16).fill(false); for (const i of idxs) a[i] = true; return a; };',
  'assert.equal(R.COOP_PAD.LS, 10, "COOP_PAD.LS should be standard left-stick click (10)");',
  'assert.equal(R.COOP_PAD.RS, 11, "COOP_PAD.RS should be standard right-stick click (11)");',
  'assert.equal(R.padToInput({ buttons: btn(R.COOP_PAD.LS), axes: [0, -1, 0, 0] }).dash, true, "LS must sprint for P2");',
  'assert.equal(R.padToInput({ buttons: btn(R.COOP_PAD.RB), axes: [0, -1, 0, 0] }).dash, true, "RB must sprint for P2");',
  'assert.equal(R.padToInput({ buttons: btn(R.COOP_PAD.RS), axes: [0, 0, 0, 0] }).guard, true, "RS must guard for P2");',
  'assert.equal(R.keysToInput((k) => k === "ControlRight").dash, true, "Right Ctrl must sprint for P2 on keyboard");',
  'assert.equal(R.keysToInput((k) => k === "Quote").dash, true, "Quote must sprint for P2 on keyboard");',
  'let p2 = R.freshP2(0, 0, 0, 0);',
  'const sprintInp = { ...R.NO_INPUT, moveY: 1, dash: true };',
  'for (let i = 0; i < 40; i++) p2 = R.stepP2(p2, sprintInp, 0, 0.05, () => 0, () => null);',
  'assert.equal(p2.sprinting, true, "P2 must report sprinting=true when dashing");',
  'assert.ok(p2.speed > 10.6 && p2.speed <= 11.321, "P2 sprint is ~11.3 m/s after NUM-132 (got " + p2.speed.toFixed(2) + ")");',
].join("\n");

test("NUM-120: runtime rules for P2 sprint", () => {
  execFileSync(process.execPath, ["--experimental-strip-types", "--input-type=module", "-e", probe], {
    cwd: root,
    stdio: "inherit",
  });
});
