// NUM-120: Real Player 2 Hero parity (HeroSword, HeroShield, SquareBomb, sprint, profile age/build),
// overhead P2 diamond removed, and real multi-bone partner emotes (4-phase non-clipping backflip, real hug, highfive, circle dance).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";

const root = new URL("..", import.meta.url).pathname;
const src = (p) => readFileSync(root + p, "utf8");

test("NUM-120: P2 uses P1's exact HeroSword, HeroShield, SquareBomb, scabbard, slash arc, multi-joint locomotion & profile quests", () => {
  const cb = src("src/game/world3d/coopBuddy.tsx");
  assert.ok(cb.includes("<SquareBomb scale={1.0} />"), "P2 bomb must render P1's exact SquareBomb mesh");
  assert.ok(cb.includes("<HeroSword />"), "P2 default sword must render P1's exact HeroSword mesh");
  assert.ok(cb.includes("<HeroShield burnable={burnable} />"), "P2 shield must render P1's exact HeroShield mesh");
  assert.ok(cb.includes("<P2SlashArc />"), "P2 must render a sword slash arc");
  assert.ok(cb.includes("sheath: sheathRef"), "P2 must wire real scabbard/sheath into HeroProposalRig");
  assert.ok(cb.includes("questsOverride: splitCoop.p2Profile?.quests"), "P2 must pass its own save quests to HeroLookCtx");
  assert.ok(cb.includes("A.lShin.current!.rotation.set"), "P2 locomotion must drive knees (lShin/rShin)");
  assert.ok(cb.includes("A.rFore.current!.rotation.set"), "P2 locomotion must drive elbows (lFore/rFore)");
  assert.ok(cb.includes("puffAt("), "P2 sprint must kick up dust puffs like P1");

  const hp = src("src/game/world3d/people/heroProposal.tsx");
  assert.ok(hp.includes("lookCtx?.questsOverride"), "HeroProposalRig must honor P2's save questsOverride for age/build");
  assert.ok(hp.includes("g.rotation.x = -mine.pitch;"), "HeroProposalRig must negate +Z-convention pitch for -Z facing");
  assert.ok(hp.includes("if (!puppet && inCoopEmote && splitCoop.emote)"), "HeroProposalRig must apply full multi-bone emote pose after cp()");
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
  'const P = await import("./src/game/world3d/partnerTagRules.ts");',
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
  'const pA = { x: 0, y: 0, z: 0 };',
  'const pB = { x: 0, y: 0, z: 2.2 };',
  'const bf = P.startPartnerEmote("backflip_over", "p1", "p2", pA, pB);',
  'const bfCrouch = P.samplePartnerEmotePoses({ ...bf, elapsed: bf.duration * 0.1 });',
  'assert.equal(bfCrouch.a.phase, "crouch");',
  'assert.ok(bfCrouch.a.lShinX < -0.5 && bfCrouch.a.rShinX < -0.5, "Backflip crouch bends knees");',
  'assert.ok(bfCrouch.a.torsoBob < -0.1, "Backflip crouch drops torso");',
  'assert.equal(bfCrouch.a.pitch, 0, "Backflip crouch stays upright before launch");',
  'const bfLaunch = P.samplePartnerEmotePoses({ ...bf, elapsed: bf.duration * 0.24 });',
  'assert.equal(bfLaunch.a.phase, "launch");',
  'assert.ok(bfLaunch.a.y > 0.7, "Backflip launch jumps high into air: " + bfLaunch.a.y);',
  'assert.ok(bfLaunch.a.lArmX < -1.0, "Backflip launch whips arms overhead");',
  'const bfTuck = P.samplePartnerEmotePoses({ ...bf, elapsed: bf.duration * 0.5 });',
  'assert.equal(bfTuck.a.phase, "tuck");',
  'assert.ok(bfTuck.a.y > 2.2, "Backflip apex clears partner high in air: " + bfTuck.a.y);',
  'assert.ok(bfTuck.a.lLegX < -1.2 && bfTuck.a.rLegX < -1.2, "Backflip tuck pulls knees tightly up");',
  'assert.ok(bfTuck.a.lShinX < -1.5 && bfTuck.a.rShinX < -1.5, "Backflip tuck curls shins tightly");',
  'assert.ok(bfTuck.a.lForeX > 1.2 && bfTuck.a.rForeX > 1.2, "Backflip tuck wraps arms tightly");',
  'assert.ok(bfTuck.a.headX < -0.3, "Backflip tuck tucks chin");',
  'assert.ok(Math.abs(bfTuck.a.pitch + Math.PI) < 0.2, "Backflip midpoint is inverted (-PI)");',
  'assert.ok(bfTuck.b.torsoBob < -0.25, "Partner B ducks low during vault");',
  'const bfLand = P.samplePartnerEmotePoses({ ...bf, elapsed: bf.duration * 0.93 });',
  'assert.equal(bfLand.a.phase, "land");',
  'assert.equal(bfLand.a.y, 0, "Backflip lands back on ground");',
  'assert.ok(Math.abs(bfLand.a.pitch + Math.PI * 2) < 1e-4, "Backflip completes full -2*PI rotation");',
  'assert.ok(bfLand.a.lShinX < -0.5, "Backflip landing bends knees to absorb impact");',
  'let minSep3D = Infinity;',
  'for (let i = 0; i <= 50; i++) {',
  '  const s = P.samplePartnerEmotePoses({ ...bf, elapsed: (bf.duration * i) / 50 });',
  '  const d3 = Math.hypot(s.a.x - s.b.x, (s.a.y + 0.85 + s.a.torsoBob) - (s.b.y + 0.85 + s.b.torsoBob), s.a.z - s.b.z);',
  '  if (d3 < minSep3D) minSep3D = d3;',
  '}',
  'assert.ok(minSep3D >= 0.95, "Backflip must never clip through partner (min 3D sep: " + minSep3D.toFixed(2) + "m)");',
  'const hug = P.startPartnerEmote("hug", "p1", "p2", pA, pB);',
  'const hugMid = P.samplePartnerEmotePoses({ ...hug, elapsed: hug.duration * 0.5 });',
  'const hugDist = Math.hypot(hugMid.a.x - hugMid.b.x, hugMid.a.z - hugMid.b.z);',
  'assert.ok(hugDist >= 0.58 && hugDist <= 0.72, "Hug spacing must be shoulder-to-shoulder (0.58..0.72m, got " + hugDist.toFixed(2) + ")");',
  'assert.ok(hugMid.a.lForeX > 1.2 && hugMid.a.rForeX > 1.2, "Hug must bend elbows to wrap around partner");',
  'assert.ok(hugMid.b.lForeX > 1.2 && hugMid.b.rForeX > 1.2, "Partner must also bend elbows to wrap arms");',
  'assert.ok(Math.abs(hugMid.a.headZ) > 0.15, "Hug must tilt heads gently so foreheads do not bonk");',
  'const hf = P.startPartnerEmote("highfive", "p1", "p2", pA, pB);',
  'const hfCrouch = P.samplePartnerEmotePoses({ ...hf, elapsed: hf.duration * 0.12 });',
  'assert.ok(hfCrouch.a.lShinX < -0.5, "High-five crouch bends knees");',
  'const cd = P.startPartnerEmote("circle_dance", "p1", "p2", pA, pB);',
  'const cdMid = P.samplePartnerEmotePoses({ ...cd, elapsed: cd.duration * 0.28 });',
  'assert.ok(cdMid.a.lForeX > 0.4 && cdMid.b.rForeX > 0.4, "Circle dance bends elbows while holding hands");',
].join("\n");

test("NUM-120: runtime rules for P2 sprint, 4-phase non-clipping backflip, real hug & upgraded emotes", () => {
  execFileSync(process.execPath, ["--experimental-strip-types", "--input-type=module", "-e", probe], {
    cwd: root,
    stdio: "inherit",
  });
});
