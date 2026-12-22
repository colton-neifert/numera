// NUM-135 PINE_CLIMB (Kal t1888u): darker forest-green pines; climb a pine's trunk to the top; at the top he holds the
// tip with his hand, leans out, left foot on the trunk, right foot hanging, and uses no stamina.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const root = new URL("..", import.meta.url).pathname;
const src = (p) => readFileSync(root + p, "utf8");
const W = "src/game/world3d/";

test("1 pines are a darker forest green", () => {
  const k = src(W + "lush/treeKit.ts");
  assert.match(k, /export const PINE: Pal = \{ top: C\("#5c8a3e"\), lit: C\("#3a6a33"\), mid: C\("#28552e"\)/);
  assert.doesNotMatch(k, /#a6d05a/);
  assert.match(k, /multiplyScalar\(1\.0\)/);
});

test("2 pine trunks are climbed to the top, other trees still end at the branch ring", () => {
  const f = src(W + "field.ts");
  assert.match(f, /export const PINE_TOP_K = 0\.8/);
  assert.match(f, /export function pineClimbTop/);
  assert.match(f, /export const BRANCH_K = 0\.52/);
  const cp = src(W + "cliffPlay.ts");
  assert.match(cp, /if \(t\.pine && t\.h && t\.h > 0\) return \{ top: pineClimbTop\(t\), kind: "tree" \}/);
  assert.match(cp, /return \{ top: treeBranchTop\(t\), kind: "tree" \}/);
  for (const p of ["lush/trees.tsx", "n64.tsx", "darkWoods.tsx", "hushWood.tsx", "DarkGroves108.tsx"]) assert.match(src(W + p), /pine:/, p + " marks pines");
  assert.match(src(W + "DarkGroves108.tsx"), /import \{ treeSolids, heightAt \} from "\.\/field"/);
});

test("3 at the top of a pine he holds on and uses no stamina; pushing down climbs back down", () => {
  const cp = src(W + "cliffPlay.ts");
  const hold = cp.slice(cp.indexOf("if (S.pineTop) {"), cp.indexOf("  // Run 487 SOLID_LUNGE (Kal"));
  assert.ok(hold.length > 100);
  assert.doesNotMatch(hold, /spend\(/, "holding at the top spends no stamina");
  assert.match(hold, /throttle < -0\.25/);
  assert.match(hold, /live\.cliffLean = PINE_TOP_LEAN/);
  assert.match(cp, /if \(t\.pine\) \{\s*S\.pineTop = true;/);
  assert.match(cp, /const PINE_TOP_LEAN = -0\.8/, "leans back, away from the trunk");
  const ends = cp.match(/live\.pineTop = null;/g) ?? [];
  assert.ok(ends.length >= 3, "top hold cleared when the climb ends, drops, or he climbs down");
});

test("4 top pose: right hand up at the tip, right foot hangs, left foot on the trunk", () => {
  const L = src(W + "climbLimbs.ts");
  const i = L.indexOf("const pineTop = live.pineTop;");
  assert.ok(i > 0);
  const blk = L.slice(i, i + 1800);
  assert.match(blk, /put\(RH, 0\.02, Math\.max\(J\[RH\]\.y \+ 0\.3, Math\.min\(pineTop\.topY - 0\.25/);
  assert.match(blk, /put\(LF, 0\.02, J\[LF\]\.y - 0\.62, FOOT_OFF\)/);
  assert.match(blk, /S\.holds\[RF\]\.set\(J\[RF\]\.x - sw\.ux \* 0\.12/);
  assert.match(blk, /\} else \{/);
});
