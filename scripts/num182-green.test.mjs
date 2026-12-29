// The old village green is an open field with one campsite beside the path.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import ts from "typescript";

// Load the real game modules, including components, for this test only.
registerHooks({
  resolve(spec, ctx, next) {
    if (spec.startsWith("@/") || ((spec.startsWith(".") || spec.startsWith("/")) && ctx.parentURL?.startsWith("file:"))) {
      const base = spec.startsWith("@/") ? new URL("../src/" + spec.slice(2), import.meta.url) : new URL(spec, ctx.parentURL);
      for (const ext of ["", ".ts", ".tsx", "/index.ts"]) {
        if (/\.(ts|tsx)$/.test(base.pathname + ext) && existsSync(fileURLToPath(base) + ext)) {
          return next(base.href + ext, ctx);
        }
      }
    }
    return next(spec, ctx);
  },
  load(url, ctx, next) {
    if (url.startsWith("file:") && (url.endsWith(".tsx") || url.endsWith(".ts"))) {
      const file = fileURLToPath(url);
      const source = ts.transpileModule(readFileSync(file, "utf8"), {
        fileName: file,
        compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
      }).outputText.replace(/import\.meta\.env(?:\.\w+)?/g, (m) => {
        const key = m === "import.meta.env" ? "" : m.slice("import.meta.env.".length);
        return "(globalThis.__greenTestEnv)" + (key ? "." + key : "");
      });
      return { format: "module", source, shortCircuit: true };
    }
    return next(url, ctx);
  },
});

globalThis.window = { navigator: globalThis.navigator, location: { search: "?island=1" }, localStorage: { getItem: () => null, setItem() {} }, addEventListener() {} };
globalThis.localStorage = globalThis.window.localStorage;
globalThis.__greenTestEnv = { DEV: false, PROD: true, MODE: "test", BASE_URL: "/", SSR: false };
const src = (name) => readFileSync(new URL("../src/game/world3d/" + name, import.meta.url), "utf8");
const load = (name) => import(new URL("../src/game/world3d/" + name, import.meta.url).href);
const F = await load("field.ts");
const V = await load("village.tsx");
const A = await load("archery.ts");
const C = await load("countStones.tsx");
const O = await load("oakHill.ts");
const P = await load("pantryPlay.tsx");

const GREEN = { x: -8, z: -121 };
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const green = (p) => dist(p, GREEN);
const label = (p) => "(" + p.x.toFixed(1) + ", " + p.z.toFixed(1) + ")";
function disc(p, r) {
  const out = [p];
  for (let ring = 1; ring <= 4; ring++) {
    for (let k = 0; k < 24; k++) {
      const a = (k * Math.PI * 2) / 24;
      out.push({ x: p.x + Math.cos(a) * (r * ring) / 4, z: p.z + Math.sin(a) * (r * ring) / 4 });
    }
  }
  return out;
}
function block(file, start) {
  const s = src(file);
  const i = s.indexOf(start);
  assert.ok(i >= 0, file + " contains " + start);
  const rest = s.slice(i);
  const end = rest.slice(start.length).search(/\n(?:export )?(?:default )?(?:function|const) /);
  return end < 0 ? rest : rest.slice(0, start.length + end);
}

test("the campsite, cook pot and three log seats stand off the dirt path", () => {
  const fire = F.GREEN_CAMPFIRE;
  assert.deepEqual({ x: fire.x, z: fire.z }, { x: 6, z: -107 });
  assert.equal(V.fireChairs.length, 3);
  for (const p of disc(fire, 3.3)) {
    assert.equal(F.pathU(p.x, p.z), 0, "campsite on path at " + label(p));
    assert.ok(!F.standingInWater(p.x, p.z), "campsite in water at " + label(p));
  }
  for (const c of V.fireChairs) {
    assert.ok(dist(c, fire) > 1.8 && dist(c, fire) < 3.2);
  }
  const pots = P.COOK_FIRES.filter((c) => dist(c, fire) < 15);
  assert.equal(pots.length, 1);
  assert.equal(dist(pots[0], fire), 0);
  assert.match(src("village.tsx"), /name="green-campsite"/);
  assert.match(src("village.tsx"), /name="green-camp-log-seat"/);
  assert.match(src("pantryPlay.tsx"), /green-camp-cookpot/);
});

test("the fire and every log seat have collision", () => {
  V.villageTrace.on = true;
  try {
    const check = (x, z, tag) => {
      V.villageTrace.tags.length = 0;
      const r = V.collideVillage(x, z);
      assert.ok(r, tag + " should push the player out");
      assert.ok(V.villageTrace.tags.includes(tag));
      assert.ok(Math.hypot(r.x - x, r.z - z) > 0.1);
    };
    check(V.FIRE_PIT.x + 0.1, V.FIRE_PIT.z, "fire");
    for (const c of V.fireChairs) {
      for (const t of [-0.45, 0, 0.45]) {
        check(c.x + Math.cos(c.yaw) * t + Math.sin(c.yaw) * 0.1, c.z - Math.sin(c.yaw) * t + Math.cos(c.yaw) * 0.1, "chair");
      }
    }
  } finally {
    V.villageTrace.on = false;
  }
  assert.match(src("WorldCanvas.tsx"), /collideVillage\(/);
});

test("removed or relocated props are gone from the old green", () => {
  const rocks = F.rockSpots().filter((r) => green(r) < 30);
  assert.deepEqual(rocks, []);
  for (const id of ["green-a", "green-b"]) assert.ok(!A.ARCHERY_TARGETS.some((t) => t.id === id));
  assert.equal(A.ARCHERY_TARGETS.length >= 2, true);
  assert.ok(V.BEACONS.length > 0);
  for (const b of V.BEACONS) {
    assert.ok(green(b) > 45, "beacon " + label(b));
    assert.ok(dist(b, O.OAK_WELL) < 6, "beacon stays by the well");
  }
  assert.doesNotMatch(src("moments.tsx"), /birdG|BIRD_PERCH|VX \+ 18, signY/);
  assert.doesNotMatch(src("valeFeel.tsx"), /CreekStones/);
  assert.doesNotMatch(src("secrets.tsx"), /LookoutSign/);
  assert.doesNotMatch(src("signs.tsx"), /PostSign \{\.\.\.vPull\(VX/);
  const lamps = block("nightLife.tsx", "const POSTS");
  for (const old of ["-16.8, -132.2", "VX - 10, VZ - 16", "VX + 6.4, VZ + 4.2", "FIRE_PIT"]) assert.ok(!lamps.includes(old), old);
  assert.match(src("nightLife.tsx"), /filter\(\(p\) => !onOldGreen\(p\)\)/);
  assert.doesNotMatch(block("secrets.tsx", "function DuskLamps"), /vPullT\(VX/);
  assert.doesNotMatch(block("wowPlay.tsx", "function VillageHearths"), /vPullT\(VX/);
  const village = src("village.tsx");
  const live = village.slice(village.indexOf("export function Village("), village.indexOf("  return (\n    <group>\n      <VillageFire />"));
  assert.equal(O.OLD_GREEN_DRESS, false);
  assert.ok(live.length > 0 && live.length < 1200);
  assert.doesNotMatch(live, /DungeonBeacons|OakFountain|N64Well|PaddockRails|Wagon|HayBale|TownSigns/);
  assert.doesNotMatch(block("village.tsx", "function VillageFire"), /<Stump/);
});

test("the middle of the green has no props within 12 m", () => {
  const props = [
    ["campfire", F.GREEN_CAMPFIRE],
    ...V.fireChairs.map((p) => ["log seat", p]),
    ...V.BEACONS.map((p) => ["beacon", p]),
    ...A.ARCHERY_TARGETS.map((p) => [p.id, p]),
    ...F.rockSpots().map((p) => ["rock", p]),
    ...P.COOK_FIRES.map((p) => [p.name, p]),
    ...C.COUNT_STONES.map((p) => ["counting stone", p]),
    ["counting chest", C.COUNT_CHEST],
    ["counting hint", C.COUNT_HINT],
  ];
  const inside = props.filter(([, p]) => green(p) <= 12).map(([n, p]) => n + " " + label(p));
  assert.deepEqual(inside, []);
  for (const p of disc(GREEN, 12)) assert.equal(V.collideVillage(p.x, p.z), null, "village collision at " + label(p));
});
