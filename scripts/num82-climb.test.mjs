import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { WALK_GRADE, gradeAt, startCliff } from "../src/game/world3d/cliffClimb.ts";
import { STEEP_LOOK, downHugAllow, keepPlantedDownhill, steepAhead } from "../src/game/world3d/slopeMove.ts";

const read = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");
const deg = (d) => Math.tan((d * Math.PI) / 180);
// A slope of `d` degrees rising toward +z, flat before z = 0.
const slope = (d) => (x, z) => (z <= 0 ? 0 : z * deg(d));

function probe(code) {
  const pre = 'globalThis.window={location:{search:"?island=1"},localStorage:{getItem:()=>null,setItem(){}},addEventListener(){}};globalThis.localStorage=window.localStorage;';
  const raw = execFileSync(process.execPath, ["--import", "./scripts/_tsregister.mjs", "--input-type=module", "-e", pre + code], {
    cwd: new URL("..", import.meta.url).pathname,
    encoding: "utf8",
    maxBuffer: 1 << 24,
  });
  return JSON.parse(raw.trim().split("\n").pop());
}

describe("NUM-82 steep hills start a climb", () => {
  it("walk limit is ~43 degrees", () => {
    assert.ok(Math.abs(WALK_GRADE - deg(43)) < 1e-9);
  });

  it("looking ahead ~0.8 m catches steep hills that one frame's step (~0.1 m) missed", () => {
    assert.equal(STEEP_LOOK, 0.8);
    // walking toward +z (dz > 0), one 60 fps run step is ~0.12 m
    for (const d of [44, 46, 50, 60, 70]) {
      const h = slope(d);
      const step = 0.12;
      const oldRule = h(0, -1 + step) - h(0, -1) > 0.45 && (h(0, -1 + step) - h(0, -1)) / step > 1.2;
      assert.equal(oldRule, false, `old rule missed ${d} deg`);
      assert.equal(steepAhead(h, 0, 0.1, 0, step), true, `${d} deg should climb`);
    }
  });

  it("hills a person can walk up (up to ~40 deg) stay walking", () => {
    for (const d of [5, 15, 25, 35, 40, 42]) assert.equal(steepAhead(slope(d), 0, -0.5, 0, 0.12), false, `${d} deg walks`);
  });

  it("going downhill or along a slope never starts a climb, and standing still never does", () => {
    const h = slope(60);
    assert.equal(steepAhead(h, 0, 3, 0, -0.12), false);
    assert.equal(steepAhead(h, 0, 3, 0.12, 0), false);
    assert.equal(steepAhead(h, 0, -0.5, 0, 0), false);
  });

  it("a cliff face stopped by a collider still reads as steep (look-ahead starts from where he stands)", () => {
    const cliff = (x, z) => (z <= 0 ? 0 : z < 0.3 ? z * 40 : 12);
    assert.equal(steepAhead(cliff, 0, -0.3, 0, 0.12), true);
  });

  it("the cliff grab accepts faces steeper than 43 degrees", () => {
    const h = slope(47);
    assert.ok(gradeAt(h, 0, 2).g > WALK_GRADE);
    assert.ok(startCliff(h, 0, 0.5, h(0, 0.5), Math.PI), "facing uphill on a 47 deg slope");
    assert.equal(startCliff(h, 0, 0.5, h(0, 0.5), 0), null, "facing away does not grab");
  });

  it("WorldCanvas uses the look-ahead for the hero on foot", () => {
    const w = read("src/game/world3d/WorldCanvas.tsx");
    assert.match(w, /steepAhead\(sampleH, live\.x, live\.z, nx - live\.x, nz - live\.z, steepGrade\)/);
  });
});

describe("NUM-82 downhill stays planted", () => {
  // Simulate the vertical part of the controller walking down a constant slope.
  function sim(angleDeg, speed, fps, hug) {
    const dt = 1 / fps;
    const g = deg(angleDeg);
    let z = 0;
    let y = 0;
    let vy = 0;
    let grounded = true;
    let airFrames = 0;
    let landings = 0;
    const floorAt = (zz) => -zz * g;
    for (let i = 0; i < fps * 3; i++) {
      const z0 = z;
      z += speed * dt;
      const floor = floorAt(z);
      vy -= 48 * dt;
      y += vy * dt;
      if (y <= floor) {
        if (!grounded) landings++;
        y = floor;
        vy = 0;
        grounded = true;
      } else {
        const drop = y - floor;
        if (hug && grounded && vy <= 0.05 && keepPlantedDownhill(drop, Math.abs(z - z0), dt)) {
          y = floor;
          vy = 0;
        } else {
          if (grounded) airFrames++;
          grounded = false;
        }
      }
    }
    return { airFrames, landings };
  }

  it("the old rule flickered airborne going downhill; the fix stays grounded with no micro-landings", () => {
    for (const [a, v, fps] of [[15, 4, 60], [25, 6, 60], [35, 8.5, 60], [45, 8.5, 30], [30, 11, 60], [20, 6, 60]]) {
      const before = sim(a, v, fps, false);
      const after = sim(a, v, fps, true);
      assert.ok(before.airFrames >= 1 && before.landings + before.airFrames >= 1, `old rule leaves the ground at ${a} deg`);
      assert.equal(after.airFrames, 0, `fixed stays grounded at ${a} deg ${v} m/s ${fps} fps`);
      assert.equal(after.landings, 0, `no false landings at ${a} deg`);
    }
  });

  it("a real ledge drop still falls", () => {
    assert.equal(keepPlantedDownhill(1.5, 0.12, 1 / 60), false);
    assert.equal(keepPlantedDownhill(0.8, 0.1, 1 / 60), false);
    assert.equal(keepPlantedDownhill(3, 0.3, 1 / 30), false);
  });

  it("the allowance grows with the step and never gets silly", () => {
    assert.ok(downHugAllow(0.2, 1 / 60) > downHugAllow(0.05, 1 / 60));
    assert.ok(downHugAllow(10, 0.5) <= 2.5);
    assert.equal(keepPlantedDownhill(0, 0.1, 1 / 60), false);
  });

  it("WorldCanvas plants him only while grounded, not jumping, not mid ledge-drop", () => {
    const w = read("src/game/world3d/WorldCanvas.tsx");
    assert.match(w, /keepPlantedDownhill\(live\.y - floor/);
    assert.match(w, /live\.grounded &&\s*vy\.current <= 0\.05 &&\s*!live\.hop/);
  });
});

describe("NUM-82 every wall climbs", () => {
  const res = probe(`
    const cp = await import("./src/game/world3d/wallSolids.ts");
    const { WALLS } = await import("./src/game/world3d/terraceWalls.ts");
    const { HILL_WALLS } = await import("./src/game/world3d/siteHill.ts");
    const { OAK_WALLS } = await import("./src/game/world3d/oakHill.ts");
    const { FACES } = await import("./src/game/world3d/wallFaces.ts");
    const { CITY, CITY_R } = await import("./src/game/world3d/cityShape.ts");
    const out = { terrace: [], hill: [], oak: [], faces: [], city: [] };
    for (const b of WALLS) out.terrace.push(cp.wallSolidTop(b.x, b.z + b.hz + 0.5) != null && cp.wallSolidTop(b.x + b.hx + 0.5, b.z) != null);
    for (const w of HILL_WALLS) out.hill.push(cp.wallSolidTop((w.x0 + w.x1) / 2, (w.z0 + w.z1) / 2) != null);
    for (const w of OAK_WALLS) out.oak.push(cp.wallSolidTop((w.x0 + w.x1) / 2, (w.z0 + w.z1) / 2) != null);
    for (const f of FACES) out.faces.push(cp.wallSolidTop(f.x, f.z) != null);
    for (const a of [0, 1, 2, 3.5, 5]) out.city.push(cp.wallSolidTop(CITY.x + Math.sin(a) * CITY_R, CITY.z + Math.cos(a) * CITY_R) != null);
    out.open = cp.wallSolidTop(0, -60);
    console.log(JSON.stringify(out));
  `);

  it("Hearth terrace walls climb from either side", () => {
    assert.ok(res.terrace.length >= 9);
    assert.ok(res.terrace.every(Boolean), JSON.stringify(res.terrace));
  });
  it("town-hill terrace walls climb (village, Oddwick, haunt, Oakstead hill)", () => {
    assert.ok(res.hill.length > 10 && res.hill.every(Boolean));
    assert.ok(res.oak.length > 5 && res.oak.every(Boolean));
  });
  it("designed wall faces climb, even the bare side", () => {
    assert.ok(res.faces.length >= 4 && res.faces.every(Boolean)); // Run 553 removed the two floating Field faces
  });
  it("the Ringhold ring wall climbs", () => {
    assert.ok(res.city.filter(Boolean).length >= 4, JSON.stringify(res.city));
  });
  it("open ground is not a wall", () => {
    assert.equal(res.open, null);
  });
  it("previously excluded house kinds and his own house climb; only the doorway at door height is not climbed", () => {
    const c = read("src/game/world3d/cliffPlay.ts");
    assert.match(c, /const NO_CLIMB_HOUSE = new Set<string>\(\)/);
    assert.doesNotMatch(c, /best\.id === "yours"/);
    // NUM-206 (Kal): he climbs beside and above the door; only the doorway itself, down at door height, stays the entrance.
    assert.doesNotMatch(c, /Never on the door side/);
    assert.match(c, /if \(inDoorway\(best, hx, hz, live\.y\) && inDoorway\(best, x, z, live\.y\)\) return null;/);
  });
  it("a wall top-out steps onto the terrace behind it", () => {
    const c = read("src/game/world3d/cliffPlay.ts");
    assert.match(c, /kind === "wall"/);
  });
});
