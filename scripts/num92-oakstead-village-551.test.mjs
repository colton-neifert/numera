// NUM-92 Run 551 OAK_VILLAGE (Kal t1520u-t1521u): bigger varied Oakstead houses with walkable lofts, solid grounded
// exterior stairs on stepped ground, no grass through stairs / porches / floors / the path, sculpted window flower boxes,
// quiet villages at night, villagers who walk home by the stairs and open their doors at dusk, and running kids
// (one turning three today).
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

const root = new URL("..", import.meta.url).pathname;
const read = (p) => readFileSync(root + p, "utf8");

const probe = String.raw`
globalThis.window={location:{search:"?island=1"},localStorage:{getItem:()=>null,setItem(){}},addEventListener(){}};globalThis.localStorage=window.localStorage;console.warn=()=>{};
const O = await import("./src/game/world3d/oakHill.ts");
const G = await import("./src/game/world3d/terraceStairGeom.ts");
const ST = await import("./src/game/world3d/terraceStairStyles.ts");
const FI = await import("./src/game/world3d/field.ts");
const TP = await import("./src/game/world3d/townPlans.ts");
const MM = await import("./src/game/musicMix.ts");
const VN = await import("./src/game/world3d/villageNight.ts");
const VT = await import("./src/game/villagerTalk.ts");
const LV = (await import("./src/game/world3d/live.ts")).live;
const GR = await import("./src/game/world3d/lush/grid.ts");
const out = {};
out.sizes = O.OAK_HOUSE_SIZE;
out.terr = O.OAK_TERRACES.map((t) => ({ id: t.id, seg: t.seg, z0: t.z0, z1: t.z1, x0: t.x0, x1: t.x1, x: t.x, z: t.z }));
out.pathZ = [-300, -334, -368, -402];
out.plans = TP.OAK_LOFT_IDS.map((id) => TP.townPlanOf(id));
out.lift = [0, 0.04, 0.5, 0.999, 1].map((u) => O.oakStairLift(u));
// Stepped ground under each flight: level at each tread centre, rising tread by tread.
out.steps = O.OAK_STAIRS.map((s) => {
  const n = O.OAK_STAIR_STEPS, L = s.zPath - s.zTop;
  const ys = [];
  for (let k = 0; k < n; k++) {
    const zc = s.zPath - L * (k + 0.5) / n;
    ys.push([FI.heightAt(s.x, zc - 0.08), FI.heightAt(s.x, zc + 0.08), FI.heightAt(s.x - 0.8, zc)]);
  }
  return ys;
});
// Solid flight pieces.
const s0 = O.OAK_STAIRS[0];
const flight = { style: ST.OAK_STAIR_STYLE[s0.id] ?? "timber", ox: s0.x, oz: 0, dx: 0, dz: 1, u0: s0.zPath, u1: s0.zTop, half: s0.half, n: O.OAK_STAIR_STEPS, seed: 1, solid: true };
const pcs = G.stairPieces(flight);
const foot = FI.heightAt(s0.x, s0.zPath + 0.3);
out.solid = { n: pcs.length, bodies: pcs.filter((p) => Math.abs(p.s[0] - (s0.half * 2 + 0.02)) < 1e-6).map((p) => ({ top: p.p[1] + p.s[1] / 2, bot: p.p[1] - p.s[1] / 2, z: p.p[2] })), foot,
  cross: pcs.filter((p) => p.s[0] > s0.half * 2 + 0.3 && p.p[2] < s0.zTop + 0.3).length,
  treadTops: [], ground: [] };
for (let k = 0; k < O.OAK_STAIR_STEPS; k++) {
  const zc = s0.zPath - (s0.zPath - s0.zTop) * (k + 0.5) / O.OAK_STAIR_STEPS;
  out.solid.ground.push(FI.heightAt(s0.x, zc));
}
out.grass = {
  stairs: O.OAK_STAIRS.map((s) => [GR.grassBlock(s.x, (s.zPath + s.zTop) / 2), GR.grassBlock(s.x + s.half + 0.1, (s.zPath + s.zTop) / 2)]),
  floors: O.OAK_TERRACES.map((t) => GR.grassBlock(t.x, t.z)),
  porch: O.OAK_TERRACES.map((t) => GR.grassBlock(t.x + 0.5, t.z1 - 0.8)),
  path: GR.grassBlock(120, -334),
  arch: [O.oakArchBlock(120, -334), O.oakArchBlock(300, -100), O.oakArchBlock(O.OAK_STAIRS[2].x, O.OAK_STAIRS[2].zPath - 1)],
};
out.night = [12, 19.5, 20, 20.5, 23, 2, 5.5, 6, 6.5, 9].map((h) => MM.villageNightLevel(h));
out.inV = [VN.inVillage(140, -352), VN.inVillage(100, -300), VN.inVillage(0, -108), VN.inVillage(600, 600), VN.inVillage(66.5, 535.8)];
// Walk a villager home from the path to each terrace door along homeStep, then back down in the morning.
out.walks = O.OAK_TERRACES.map((t, i) => {
  const s = O.OAK_STAIRS[i];
  const door = { x: t.x, z: t.z + O.OAK_HOUSE_SIZE[t.id].d / 2 + 1.4 };
  const r = VN.homeRoute(t.id, door, { x: door.x, z: door.z - 2.1 });
  let p = { x: s.x + 14, z: out.pathZ[t.seg] + 1.1 };
  let off = 0, n = 0, reached = false;
  const onWall = (x, z) => O.OAK_WALLS.some((w) => x > w.x0 && x < w.x1 && z > w.z0 && z < w.z1);
  for (; n < 4000; n++) {
    if (Math.hypot(p.x - door.x, p.z - door.z) < 0.7) { reached = true; break; }
    const tg = VN.homeStep(p.x, p.z, r, "in");
    const dx = tg.x - p.x, dz = tg.z - p.z, d = Math.hypot(dx, dz) || 1, st = Math.min(d, 0.06);
    p = { x: p.x + dx / d * st, z: p.z + dz / d * st };
    if (onWall(p.x, p.z)) off++;
  }
  let back = 0, offB = 0, done = false;
  for (; back < 4000; back++) {
    const tg = VN.homeStep(p.x, p.z, r, "out");
    if (!tg) { done = true; break; }
    const dx = tg.x - p.x, dz = tg.z - p.z, d = Math.hypot(dx, dz) || 1, st = Math.min(d, 0.06);
    p = { x: p.x + dx / d * st, z: p.z + dz / d * st };
    if (onWall(p.x, p.z)) offB++;
  }
  return { id: t.id, reached, off, done, offB, endZ: p.z, pathZ: out.pathZ[t.seg] };
});
const now = 100;
VN.openNpcDoor("oak0", now, 0.9);
out.door = [VN.npcDoorOpen("oak0", now + 0.5), VN.npcDoorOpen("oak0", now + 1.2), VN.npcDoorOpen("home", now)];
out.bday = [];
for (let d = 0; d < 90; d++) out.bday.push(VT.tibbyLines("Hero", d, 0).some((l) => l.text.includes("Today's my birthday")));
out.after = [1, 2, 3, 32].map((d) => VT.tibbyLines("Hero", d, 0).some((l) => l.text.includes("Yesterday was my birthday")));
out.tibbyOther = [0, 1, 2, 3].map((k) => VT.tibbyLines("Hero", 5, k).map((l) => l.text).join(" "));
out.wim = [1, 5].map((d) => VT.wimLines(d, 0).some((l) => l.text.includes("turning three today")));
out.bands = [8, 13, 18, 22].map((h) => VT.timeBand(h));
out.remarks = [];
for (const h of [8, 13, 18, 22]) for (const p of ["path", "door", "running"]) for (let k = 0; k < 4; k++) out.remarks.push(VT.livingRemark("fern", "Fern", "Hero", k, h, p));
out.repeat = [0, 3, 6].map((k) => VT.livingRemark("fern", "Fern", "Hero", k, 13, "path"));
out.turns = [];
for (const [talking, who] of [[true, "fern"], [true, "fern"], [false, null], [true, "fern"], [true, "other"]]) out.turns.push(VT.talkTurn("fern", talking, who));
// remarkNow: the same villager at different times / conversations gets different remarks.
const fernN = { id: "fern", name: "Fern", x: 120, z: -332.9 };
out.fernTalk = [];
for (const [talking, who, day] of [[true, "fern", 0.1], [true, "fern", 0.1], [false, null, 0.1], [true, "fern", 0.1], [false, null, 0.5], [true, "fern", 0.5]]) {
  LV.talking = talking; LV.talkNpc = who; LV.day = day;
  out.fernTalk.push(VT.remarkNow(fernN, "Hero"));
}
console.log(JSON.stringify(out));
`;

const raw = execFileSync(process.execPath, ["--import", "./scripts/_tsregister.mjs", "--input-type=module", "-e", probe], { cwd: root, encoding: "utf8", maxBuffer: 1 << 26 });
const R = JSON.parse(raw.trim().split("\n").pop());

test("Run 551: Oakstead houses are bigger and varied, terraces sized to them and clear of the next path", () => {
  const old = { farm: [10.8, 9.6], shop: [14.8, 13.2], oak0: [9.2, 8.4], home: [10.8, 9.6], cabin: [10.8, 9.6], oak1: [9.2, 8.4] };
  for (const [id, [w, d]] of Object.entries(old)) assert.ok(R.sizes[id].w * R.sizes[id].d > w * d * 1.2, id + " is roomier");
  const shapes = new Set(Object.values(R.sizes).map((s) => (s.w / s.d).toFixed(2)));
  assert.ok(shapes.size >= 6, "footprints vary in shape");
  for (const t of R.terr) {
    assert.ok(t.z0 > R.pathZ[t.seg] - 32 + 2, t.id + " terrace back stays clear of the next path up");
    const sz = R.sizes[t.id];
    assert.ok(t.x0 < t.x - sz.w / 2 && t.x1 > t.x + sz.w / 2 && t.z0 < t.z - sz.d / 2, t.id + " terrace holds its house");
    assert.ok(t.z1 - (t.z + sz.d / 2) >= 2.0, t.id + " has a dooryard in front of the door");
  }
  const look = read("src/game/world3d/houseLook.tsx");
  const talls = [...look.matchAll(/tall: ([\d.]+)/g)].map((m) => +m[1]);
  assert.ok(new Set(talls).size >= 5 && Math.max(...talls) >= 1.2 && Math.min(...talls) < 1, "house heights / roof pitch vary");
  const h = read("src/game/world3d/house.tsx");
  assert.match(h, /OAK_HOUSE_SIZE\[h\.id\]/);
  assert.match(h, /scale: \[1, houseTallOf\(id\), 1\]/);
  assert.match(h, /roofLift\(h\) \* houseTallOf\(h\.id\) \+ 4\.2/, "zip lines clear the taller roofs");
  assert.match(h, /\* houseTallOf\(h\.id\) \+ 0\.15/, "roof standing follows the taller roofs");
});

test("Run 551: Oakstead cottages have the walkable loft (stair + gallery + rails)", () => {
  assert.deepEqual(R.plans, ["tower", "tower", "tower", "tower", "tower"]);
});

test("Run 551: Oakstead stairs stand on stepped ground and are drawn as solid closed blocks", () => {
  assert.ok(R.lift[1] < 0.09 && R.lift[2] > 0.45 && R.lift[2] < 0.6 && R.lift[3] > 0.95, "stepped 0..1 lift");
  assert.equal(R.lift[0], 0);
  assert.equal(R.lift[4], 1);
  for (const fl of R.steps) {
    for (let k = 0; k < fl.length; k++) {
      const [a, b] = fl[k];
      assert.ok(Math.abs(a - b) < 0.02, "each tread is level");
      if (k) assert.ok(a - fl[k - 1][0] > 0.12, "each tread is a real step up");
    }
  }
  const S = R.solid;
  assert.equal(S.bodies.length, 12, "one closed body per step");
  for (let k = 0; k < 12; k++) {
    const b = S.bodies[k];
    assert.ok(b.bot < S.foot - 0.3, "step body reaches into the ground below the foot");
    assert.ok(Math.abs(b.top - (S.ground[k] - 0.1)) < 0.02, "step body tops out right under its tread");
  }
  assert.equal(S.cross, 0, "no crossbar over the top step");
  const g = read("src/game/world3d/terraceStairGeom.ts");
  assert.match(g, /solid\?: boolean/);
  assert.match(read("src/game/world3d/oakHillArt.tsx"), /solid: true/);
});

test("Run 551: no grass on stairs, porches, house floors or the village path", () => {
  for (const [mid, cheek] of R.grass.stairs) assert.deepEqual([mid, cheek], [0, 0]);
  assert.ok(R.grass.floors.every((v) => v === 0), "house floors");
  assert.ok(R.grass.porch.every((v) => v === 0), "porches / doorways");
  assert.equal(R.grass.path, 0);
  assert.deepEqual(R.grass.arch, [true, false, true]);
  assert.match(read("src/game/world3d/lush/grid.ts"), /if \(oakArchBlock\(x, z\)\) return 0;/);
});

test("Run 551: sculpted window flower boxes replace the green ball and the flat block", () => {
  const h = read("src/game/world3d/house.tsx");
  assert.doesNotMatch(h, /args: \[\.14, 8, 6\] \}\), _jsx\("meshStandardMaterial", \{ color: "#3d8a58" \}\)/, "no green ball in a pot");
  assert.match(h, /_jsx\(FlowerBox, \{ position: \[-\.16 \* sg/);
  const look = read("src/game/world3d/houseLook.tsx");
  assert.match(look, /<FlowerBox /);
  assert.doesNotMatch(look, /"fl" \+ x/);
  const fb = read("src/game/world3d/flowerBox.tsx");
  for (const w of ["stem", "petal", "leaves"]) assert.match(fb, new RegExp(w));
  assert.match(fb, /mergeGeometries/);
});

test("Run 551: village music fades out at night (7:30-8:30 PM) and back in at dawn (5:30-6:30 AM)", () => {
  const [noon, a, mid, b, late, two, c, half, d, nine] = R.night;
  assert.equal(noon, 1);
  assert.equal(a, 1);
  assert.ok(mid > 0.2 && mid < 0.8);
  assert.equal(b, 0);
  assert.equal(late, 0);
  assert.equal(two, 0);
  assert.equal(c, 0);
  assert.ok(half > 0.2 && half < 0.8);
  assert.equal(d, 1);
  assert.equal(nine, 1);
  assert.match(read("src/game/music.ts"), /selectVillageMusic\([\s\S]*?villageNightLevel\(gameClock\(\)\.t\),?\s*\)/);
  assert.match(read("src/game/villageMusic.ts"), /level: amount \* night/);
});

test("Run 551: villagers on Oakstead's hill walk home by the stairs, open their doors, and come back down at dawn", () => {
  assert.deepEqual(R.inV, [true, true, false, false, true]); // Run 553 wiped Old Oakstead (0, -108) to open land
  for (const w of R.walks) {
    assert.ok(w.reached, w.id + " reaches the doorstep");
    assert.equal(w.off, 0, w.id + " never walks through a terrace wall going in");
    assert.ok(w.done, w.id + " gets back down in the morning");
    assert.equal(w.offB, 0, w.id + " never walks through a terrace wall coming out");
    assert.ok(Math.abs(w.endZ - w.pathZ) < 2.2, w.id + " ends on the path");
  }
  assert.deepEqual(R.door, [true, false, false]);
  const a = read("src/game/world3d/actors.tsx");
  assert.doesNotMatch(a, /Math\.hypot\(x - VX0, z - VZ0\) < 70/, "old green-only test gone");
  assert.match(a, /inVillage\(x, z\)/);
  assert.match(a, /openNpcDoor\(home\.id, now\)/);
  assert.match(read("src/game/world3d/house.tsx"), /if \(npcDoorOpen\(id, _\.clock\.elapsedTime\)\) want = 1;/);
});

test("Run 551: running villagers and the birthday kid", () => {
  console.log("FERN", JSON.stringify(R.fernTalk));
  const d = read("src/game/dialogue.ts");
  assert.match(d, /runs\?: boolean/);
  assert.match(d, /tibbyLines\(name, gameDay\(\)/);
  assert.match(read("src/game/villagerTalk.ts"), /Don't you know\?! Don't you KNOW\?! Today's my birthday! I'm turning THREE!/);
  const kids = [...d.matchAll(/id: "(tibby|wim)",[\s\S]*?kid: true,\s*runs: true,\s*x: ([\d.-]+),\s*z: ([\d.-]+)/g)];
  assert.equal(kids.length, 2);
  for (const k of kids) assert.ok(Math.hypot(+k[2] - 140, +k[3] + 352) < 112, k[1] + " runs about Oakstead's hill");
  const a = read("src/game/world3d/actors.tsx");
  assert.match(a, /const runK = runs \? 3\.0 : 1;/);
  assert.match(a, /\(!hero && npcV > 3\.3\)/, "running villagers use the running stride");
  assert.match(read("src/game/world3d/WorldCanvas.tsx"), /runs=\{n\.runs\}\s*stroll=\{n\.route\}/);
});

test("Run 551: Tibby's birthday is one day in thirty, with a day-after line and playful lines otherwise", () => {
  const days = R.bday.map((b, d) => (b ? d : -1)).filter((d) => d >= 0);
  assert.deepEqual(days, [1, 31, 61]);
  assert.deepEqual(R.after, [false, true, false, true]);
  assert.equal(new Set(R.tibbyOther).size, 4, "other days rotate playful lines");
  assert.ok(R.tibbyOther.some((s) => s.includes("race me to the big oak")) && R.tibbyOther.some((s) => s.includes("frog")) && R.tibbyOther.some((s) => s.includes("how fast I can run")));
  assert.deepEqual(R.wim, [true, false], "Wim only mentions the birthday on the day");
});

test("Run 551: villagers vary their lines by time of day, place and repeat talks", () => {
  assert.deepEqual(R.bands, ["morning", "afternoon", "dusk", "evening"]);
  assert.ok(new Set(R.remarks).size >= 12, "many distinct remarks: " + new Set(R.remarks).size);
  assert.equal(new Set(R.repeat).size, 3, "repeat talks change the line");
  assert.deepEqual(R.turns, [0, 0, 0, 1, 1], "one turn per conversation");
  assert.equal(R.fernTalk.length, 6);
  assert.equal(R.fernTalk[0], R.fernTalk[1], "stable within one conversation");
  assert.ok(new Set([R.fernTalk[0], R.fernTalk[3], R.fernTalk[5]]).size >= 2, "changes across conversations / times: " + JSON.stringify(R.fernTalk));
  const d = read("src/game/dialogue.ts");
  assert.match(d, /const remark = remarkNow\(placed, ctx\.name\);/);
  assert.match(d, /return \[\.\.\.all, \{ speaker: placed\.name, text: remark \}\];/);
});
