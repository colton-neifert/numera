// NUM-8 Island Plan Phase 4 (Run 534): the Workshop on the Wind Cliff (docs/island-plan.md §5.3). Payton's hard early
// quest on top of the Wind Cliff: a math Gear Lock, the Wind Bells order puzzle, and the flyer's chest with the Wind
// Kite (his Skybelt wings became kite cloth on 2026-11-27). Pure rules + placement + wiring + save checks.
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync, existsSync } from "node:fs";

const root = new URL("..", import.meta.url).pathname;
const read = (p) => readFileSync(root + p, "utf8");
const probe = String.raw`
globalThis.window={location:{search:"?island=1"},localStorage:{getItem:()=>null,setItem(){}},addEventListener(){}};globalThis.localStorage=window.localStorage;console.warn=()=>{};
const W = await import("./src/game/world3d/island/windWorkshopRules.ts");
const FI = await import("./src/game/world3d/field.ts");
const I = await import("./src/game/world3d/island/islandShape.ts");
const T = await import("./src/game/templePlan.ts");
const out = {};
const spots = [["hatch", W.WS_HATCH.x, W.WS_HATCH.z, W.WS_HATCH_USE_R]];
W.WS_DIALS.forEach((d, i) => spots.push(["dial" + i, d.x, d.z, W.WS_DIAL_R]));
W.WS_BELLS.forEach((d, i) => spots.push(["bell" + i, d.x, d.z, W.WS_BELL_R]));
out.spots = spots.map(([id, x, z, r]) => ({ id, x, z, r, h: FI.fieldHeight(x, z), inside: W.inWorkshop(x, z) }));
// The ruin floor (r 9.6 round the hatch) and the wreck's wing tips must all sit on the flat top.
out.floor = [];
for (let k = 0; k < 24; k++) { const a = k / 24 * Math.PI * 2; out.floor.push(FI.fieldHeight(W.WS_HATCH.x + Math.sin(a) * 9.6, W.WS_HATCH.z + Math.cos(a) * 9.6)); }
out.wreck = [];
for (const [lx, lz] of [[0, 0], [3.4, -2.8], [-4.6, -1.0], [-3.0, -3.2], [0, 3.6], [2.6, -0.6]]) {
  const c = Math.cos(W.WS_WRECK.yaw), s = Math.sin(W.WS_WRECK.yaw);
  out.wreck.push(FI.fieldHeight(W.WS_WRECK.x + lx * c + lz * s, W.WS_WRECK.z - lx * s + lz * c));
}
out.bench = FI.fieldHeight(W.WS_BENCH.x, W.WS_BENCH.z);
out.cliff = I.WIND_CLIFF;
out.base = FI.fieldHeight(W.WS.x, W.WS.z - 60);
// Stages
out.stages = [W.wsStage(undefined), W.wsStage({}), W.wsStage({ wsLock: 1 }), W.wsStage({ wsLock: 1, wsBells: 1 }), W.wsStage({ wsLock: 1, wsBells: 1, wsChest: 1 }), W.wsStage({ wsBells: 1, wsChest: 1 })];
// Lock across grades
let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
out.locks = {};
for (const g of ["k1", "g23", "g45", "g68"]) {
  const rows = [];
  for (let n = 0; n < 25; n++) {
    const L = W.makeLock(g, undefined, rnd);
    const startRight = L.dials.some(W.dialRight);
    const prompts = new Set(L.dials.map((d) => d.p.prompt)).size;
    const opensAtStart = W.lockOpens(L);
    // turn each dial to its answer
    const turns = [];
    for (let i = 0; i < 3; i++) { let k = 0; while (!W.dialRight(L.dials[i]) && k < 10) { W.turnDial(L, i); k++; } turns.push(k); }
    const opens = W.lockOpens(L);
    let bt = 0; do { W.turnDial(L, 1); bt++; } while (W.dialRight(L.dials[1]) && bt < 8);
    const afterBreak = W.lockOpens(L);
    rows.push({ n: L.dials.length, startRight, prompts, opensAtStart, turns, opens, afterBreak, label: W.dialLabel(L.dials[0]) });
  }
  out.locks[g] = rows;
}
out.fallback = W.makeLock("g23", undefined, rnd, () => ({ prompt: "1 + 1 = ?", answer: "2", choices: ["2", "3", "4", "5"], topic: "add" }));
out.fallbackPrompts = out.fallback.dials.map((d) => d.p.prompt);
out.fallbackOk = out.fallback.dials.every((d) => d.p.choices.includes(d.p.answer));
// Bells
out.bells = {};
for (const g of ["k1", "g23", "g45", "g68"]) {
  const rows = [];
  for (let n = 0; n < 25; n++) {
    const B = W.makeBells(g, rnd);
    let next = 0; const res = [];
    for (const i of B.rung) { const r = W.ringBell(B, next, i); res.push(r.res); next = r.next; }
    const again = W.ringBell(B, 1, B.rung[0]);
    const wrong = W.ringBell(B, 1, B.rung[3]);
    rows.push({ labels: B.labels, values: B.values, distinct: new Set(B.values).size, res, again, wrong, sorted: B.rung.map((i) => B.values[i]) });
  }
  out.bells[g] = rows;
}
out.rates = [0, 1, 2, 3].map(W.bellRate);
out.prize = [W.wsPrize(false, true), W.wsPrize(false, false), W.wsPrize(true, true), W.wsPrize(true, false)];
// Save: workshop flags ride along with the other quests through the 8-temple migration untouched.
out.saved = T.migrateTemplePlan8([], { wsLock: 1, wsBells: 1, wsChest: 1, wsHeart: 0 }, {});
out.lines = W.WS_LINES;
console.log(JSON.stringify(out));
`;
const raw = execFileSync(process.execPath, ["--import", "./scripts/_tsregister.mjs", "--input-type=module", "-e", probe], { cwd: root, encoding: "utf8", maxBuffer: 1 << 26 });
const R = JSON.parse(raw.trim().split("\n").pop());

test("Phase 4 workshop: it sits on the flat top of the Wind Cliff, a real climb above the ground below", () => {
  assert.equal(R.cliff.x, 520);
  for (const s of R.spots) {
    assert.ok(Math.abs(s.h - R.cliff.top) < 0.05, s.id + " on the flat top (" + s.h + ")");
    assert.ok(s.inside, s.id + " inside the workshop area");
  }
  for (const h of R.floor) assert.ok(Math.abs(h - R.cliff.top) < 0.05, "ruin floor rim on the flat top (" + h + ")");
  for (const h of R.wreck) assert.ok(h > R.cliff.top - 0.3, "crashed flyer on the top, not hanging off the edge (" + h + ")");
  assert.ok(Math.abs(R.bench - R.cliff.top) < 0.05, "workbench on the top");
  assert.ok(R.cliff.top - R.base > 40, "the cliff is a real climb (" + (R.cliff.top - R.base).toFixed(1) + " m)");
});

test("Phase 4 workshop: every interact spot is reachable on its own (no two prompts fight over one place)", () => {
  for (const a of R.spots) for (const b of R.spots) {
    if (a.id >= b.id) continue;
    const d = Math.hypot(a.x - b.x, a.z - b.z);
    assert.ok(d >= Math.max(a.r, b.r) + 0.4, a.id + " / " + b.id + " are " + d.toFixed(2) + " m apart");
  }
});

test("Phase 4 workshop: stages go lock -> bells -> chest -> done, from additive save flags", () => {
  assert.deepEqual(R.stages, ["lock", "lock", "bells", "chest", "done", "lock"]);
});

test("Gear Lock: three different grade-band sums, never pre-solved; opens only when all three are right", () => {
  for (const [g, rows] of Object.entries(R.locks)) {
    for (const r of rows) {
      assert.equal(r.n, 3, g + ": three dials");
      assert.equal(r.startRight, false, g + ": no dial starts on its answer");
      assert.equal(r.prompts, 3, g + ": three different sums");
      assert.equal(r.opensAtStart, false);
      assert.ok(r.turns.every((k) => k >= 1 && k <= 9), g + ": each answer is a few turns away");
      assert.equal(r.opens, true, g + ": all right opens");
      assert.equal(r.afterBreak, false, g + ": one wrong gear keeps it shut");
      assert.ok(r.label.length > 3 && !/\?$/.test(r.label), g + ": the dial label shows a number, not a question mark: " + r.label);
    }
  }
  assert.equal(R.fallbackPrompts.length, 3);
  assert.equal(new Set(R.fallbackPrompts).size, 3, "fallback sums when the band repeats one problem");
  assert.ok(R.fallbackOk);
});

test("Wind Bells: four different numbers, smallest to biggest wins; wrong resets; a rung bell is ignored", () => {
  for (const [g, rows] of Object.entries(R.bells)) {
    for (const r of rows) {
      assert.equal(r.distinct, 4, g + ": four different numbers " + r.labels);
      assert.deepEqual(r.res, ["ok", "ok", "ok", "done"], g);
      for (let k = 1; k < 4; k++) assert.ok(r.sorted[k] > r.sorted[k - 1], g + ": order is smallest first");
      assert.deepEqual(r.again, { res: "again", next: 1 });
      assert.deepEqual(r.wrong, { res: "wrong", next: 0 });
    }
  }
  assert.ok(R.bells.g68.some((r) => r.values.some((v) => v % 1 !== 0)), "older kids order decimals");
  assert.ok(R.bells.g45.every((r) => r.values.every((v) => v >= 100 && v <= 999)), "grade 4-5 orders look-alike three-digit numbers");
  for (let k = 1; k < 4; k++) assert.ok(R.rates[k] > R.rates[k - 1], "each bell in order rings a higher note");
});

test("Prize: the Wind Kite first; a file that already has a kite gets a Heart Container, then rupees", () => {
  assert.deepEqual(R.prize, ["kite", "kite", "container", "coins"]);
});

test("Save: workshop flags survive the save migration untouched", () => {
  assert.equal(R.saved.wsLock, 1);
  assert.equal(R.saved.wsBells, 1);
  assert.equal(R.saved.wsChest, 1);
});

test("Wiring: stepped from the hero loop, drawn by the island, prize goes through the shared chest cutscene", () => {
  const wc = read("src/game/world3d/WorldCanvas.tsx");
  assert.match(wc, /import \{ stepWindWorkshop \} from "\.\/island\/windWorkshop"/);
  assert.match(wc, /worldId === "meadow" && ISLAND_ON\) stepWindWorkshop\(dt\)/);
  assert.match(wc, /quests\?\.wsChest \?\? 0\) > 0 && gg\.grantHeartContainer\("ridgeKiteSpare"\)/, "the ridge prize becomes a heart for files that got the kite early");
  const ia = read("src/game/world3d/island/islandArt.tsx");
  assert.match(ia, /<WindWorkshop \/>/);
  const ws = read("src/game/world3d/island/windWorkshop.tsx");
  assert.match(ws, /live\.chestOpen = \{ id: "ws-chest"/);
  assert.match(ws, /grantLater: \(\) => void grantWorkshopPrize\(\)/);
  assert.match(ws, /g\.grantGlider\(\)/);
  assert.match(ws, /grantHeartContainer\(WS_Q\.heart\)/);
  assert.match(ws, /g\.noteMath\(true\)/);
  assert.match(ws, /g\.noteMath\(false\)/);
  const items = read("src/game/items.ts");
  assert.match(items, /\| "kite";/);
  assert.match(items, /kite: \{ title: "You got the Wind Kite!"/);
  assert.match(read("src/game/world3d/getItemAloft.tsx"), /case "kite": return <AloftKite \/>/);
});

test("iPad-safe and original: merged meshes, no shadows or textures, recorded clips only, no borrowed names", () => {
  const ws = read("src/game/world3d/island/windWorkshop.tsx");
  const rules = read("src/game/world3d/island/windWorkshopRules.ts");
  const kite = read("src/game/world3d/island/aloftKite.tsx");
  for (const src of [ws, rules, kite]) {
    assert.doesNotMatch(src, /castShadow|receiveShadow|TextureLoader|useTexture|pointLight/);
    assert.doesNotMatch(src, /nintendo|zelda|hylian|korok|sheikah|paraglider|revali|triforce|rupee shop|Skybelt/i);
  }
  assert.match(ws, /customProgramCacheKey = \(\) => "ws-534-"/);
  assert.match(ws, /bakeParts/);
  const meshes = (ws.match(/<mesh\b/g) || []).length;
  assert.ok(meshes <= 10, "a handful of mesh tags, the rest baked (" + meshes + ")");
  const clips = [...ws.matchAll(/clip\("([a-z0-9-]+)"/g)].map((m) => m[1]);
  assert.ok(clips.length >= 6);
  for (const c of new Set(clips)) assert.ok(existsSync(root + "public/game/sfx/" + c + ".mp3"), "recorded clip " + c + " exists");
  assert.doesNotMatch(ws, /generateSound|textToSound|api\.elevenlabs/i);
});

test("Kid-friendly lines: short, clear, no spoilers", () => {
  for (const [k, v] of Object.entries(R.lines)) {
    assert.ok(v.length < 140, k + " is short");
    assert.doesNotMatch(v, /Malverak|dragon|castle|seven years|time skip/i, k + " has no spoilers");
  }
});
