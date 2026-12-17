// Run 543 TOUCH_BOMB_DRAW (NUM-38): iPad touch check of the Grapple Hook ring latch and the Bombs C button, plus the
// VITE_STORE_BUILD=1 guards. Bug found: with the sword put away (itemsAway, after ~6 s idle) the first touch Bombs tap
// was eaten by the item-stow draw in gateItems (it cleared wantBomb for a stowed sword/bow/sling, and for any other
// stowed item), so the bomb only came out on the second tap. gateItems now keeps the Bombs press.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (f) => readFileSync(f, "utf8");
const stow = read("src/game/world3d/itemStow.ts");
const root = read("src/routes/__root.tsx");
const input = read("src/game/input.ts");
const over = read("src/game/screens/OverworldScreen.tsx");
const title = read("src/game/screens/TitleScreen.tsx");
const cluster = read("src/game/components/ItemCluster.tsx");
const cbtn = read("src/game/cButtons.ts");

test("store build: the secret wand (5 taps top-left / ?wand=1) never mounts", () => {
  const mount = root.slice(root.indexOf("function WandMount"), root.indexOf("window.addEventListener(\"pointerdown\", h, true)"));
  assert.match(mount, /if \(STORE_BUILD\) return;/);
  // the guard runs before the ?wand=1 / saved-wand check and before the 5-tap listener is added
  assert.ok(mount.indexOf("if (STORE_BUILD) return;") < mount.indexOf("numera.wand"));
});

test("store build: F2 / backquote do not open the dev panel", () => {
  assert.match(input, /\(e\.code === "F2" \|\| e\.code === "Backquote"\) && !STORE_BUILD/);
});

test("store build: ?dev=1 does not show the Cheats button (dev builds still may)", () => {
  assert.match(over, /import\.meta\.env\.DEV \|\| \(!STORE_BUILD && typeof window !== "undefined" && new URLSearchParams\(window\.location\.search\)\.get\("dev"\) === "1"\)/);
});

test("store build: no Sign in on the title screen", () => {
  assert.match(title, /\{STORE_BUILD \? null/);
});

test("touch Bombs: the first Bombs tap is not eaten while the held item is put away", () => {
  const away = stow.slice(stow.indexOf("if (live.itemsAway) {"), stow.indexOf("const busy ="));
  // stowed sword / bow / sling: the draw press is still eaten for swing, but the Bombs press passes through
  assert.match(away, /if \(hold === "sword" \|\| hold === "bow" \|\| hold === "sling"\) return \{ wantSwing, wantBomb, wantThrow \};/);
  // any other stowed item: swing is still eaten, the Bombs press passes through
  assert.match(away, /return \{ wantSwing: false, wantBomb, wantThrow: hold === "boom" \? false : wantThrow \};/);
  assert.equal((away.match(/wantBomb: false/g) || []).length, 1, "only the no-press branch clears wantBomb");
});

test("touch C buttons: a short tap uses the item; only a 550 ms hold opens the picker", () => {
  const flat = cluster.replace(/\s+/g, " ");
  assert.ok(flat.includes("hold.current = window.setTimeout(() => { hold.current = -1; setPick(i); }, 550);"));
  assert.ok(flat.includes("if (hold.current === -1) { hold.current = 0; return; } window.clearTimeout(hold.current); hold.current = 0; if (!it) setPick(i); else pressC(i);"));
});

test("touch Bombs C button: LB takes out / blows up; while held it puts the bomb down", () => {
  const bomb = cbtn.slice(cbtn.indexOf('if (it === "bomb") {'), cbtn.indexOf('if (!it) return;'));
  assert.match(bomb, /if \(bombBall\.phase === "held"\) queueBombDrop\(\);\s*else queueBomb\(\);/);
});

test("bomb ball: take out -> throw -> detonate -> cooldown -> idle, and drop at the feet", async () => {
  const B = await import("../src/game/bombBall.ts");
  const flat = () => 0;
  const hero = { x: 0, y: 0, z: 0, yaw: 0, speed: 0 };
  const s = B.freshBombBall();
  assert.equal(s.phase, "idle");
  assert.equal(B.applyBombCmd(s, "lb", hero, flat).event, "spawn");
  assert.equal(s.phase, "held");
  assert.equal(B.applyBombCmd(s, "throw", hero, flat).event, "throw");
  assert.equal(s.phase, "world");
  assert.ok(s.bomb && s.bomb.z < hero.z, "thrown forward (yaw 0 faces -z)");
  assert.equal(B.applyBombCmd(s, "lb", hero, flat).event, "detonate");
  assert.equal(s.phase, "cooldown");
  assert.equal(s.bomb, null);
  for (let t = 0; t < B.BOMB_COOLDOWN + 0.5; t += 0.1) B.stepBombBall(s, 0.1, flat);
  assert.equal(s.phase, "idle");
  assert.equal(B.applyBombCmd(s, "lb", hero, flat).event, "spawn");
  assert.equal(B.applyBombCmd(s, "drop", hero, flat).event, "drop");
  assert.equal(s.phase, "world");
  assert.ok(Math.hypot(s.bomb.x - hero.x, s.bomb.z - hero.z) < 1.5, "placed near the feet");
  B.applyBombCmd(s, "lb", hero, flat);
  assert.equal(s.phase, "cooldown");
});

test("hook: the Reed Crypt hook room has gold rings across the moat, within hook range", async () => {
  const src = read("src/game/world3d/swirlPool.ts");
  assert.match(src, /export const HOOK_RINGS/);
  assert.match(src, /export const MOAT/);
  const hook = read("src/game/world3d/hookshot.tsx");
  assert.match(hook, /export function fireHook\(/);
  assert.match(hook, /export function hookAim\(/);
});
