// NUM-63 TITLE_PEAK (Kal t1284u-t1295u): the title opening is the REAL 3D hero on a REAL reachable mountain top in
// the world (the island's highest summit on the north spine) at a warm painted sunset, one foot up on a rock, sword
// out, looking over the land far below. Checks the peak is real and reachable, the pose / sword-out config, the rig
// hook, that the live 3D scene is the primary title, no Dad / battle opening, no spoilers, and the iPad budgets.
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { describe, it } from "node:test";

// The played world is the island (on by default in the browser; node needs the flag before field.ts loads).
globalThis.window = { location: { search: "?island=1" }, localStorage: { getItem: () => null, setItem() {} }, addEventListener() {} };
globalThis.localStorage = globalThis.window.localStorage;
const { register } = await import("node:module");
register("./_tsxload.mjs", import.meta.url);

const I = await import("../src/game/world3d/island/islandShape.ts");
const f = await import("../src/game/world3d/field.ts");
const T = await import("../src/game/world3d/titlePeak.ts");

const read = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");
const P = T.TITLE_PEAK;

describe("NUM-63 title peak is a real, reachable place in the world", () => {
  it("the island is on, as in the played game", () => {
    assert.equal(I.ISLAND_ON, true);
  });

  it("the title ground is the island ground, and the world's own height agrees at the top", () => {
    assert.equal(T.titleGround(P.x, P.z), I.islandMacro(P.x, P.z));
    for (const [dx, dz] of [[0, 0], [30, 0], [-80, 40], [0, -300], [250, 120]]) {
      assert.equal(T.titleGround(P.x + dx, P.z + dz), I.islandMacro(P.x + dx, P.z + dz));
    }
    const world = f.heightAt(P.x, P.z);
    assert.ok(Math.abs(world - T.titleGround(P.x, P.z)) < 3, "world " + world + " vs island " + T.titleGround(P.x, P.z));
    assert.ok(world > 180, "a tall summit, world height " + world);
  });

  it("is the local high point of the summit", () => {
    const top = f.heightAt(P.x, P.z);
    for (let x = P.x - 80; x <= P.x + 80; x += 4)
      for (let z = P.z - 80; z <= P.z + 80; z += 4) {
        if (x === P.x && z === P.z) continue;
        assert.ok(f.heightAt(x, z) <= top + 0.01, "higher ground at " + x + "," + z);
      }
  });

  it("the land far below: the ground drops well under the top in every direction", () => {
    const top = f.heightAt(P.x, P.z);
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      let low = Infinity;
      for (let r = 300; r <= 900; r += 50) low = Math.min(low, f.heightAt(P.x + Math.cos(a) * r, P.z + Math.sin(a) * r));
      assert.ok(low < top - 80, "dir " + k + " lowest " + low);
    }
  });

  it("a land-only path reaches the peak from the village (Oakstead)", () => {
    const step = 10, x0 = -1600, z0 = -1500, W = 320, H = 300;
    const hs = new Float32Array(W * H);
    for (let i = 0; i < W; i++) for (let j = 0; j < H; j++) hs[i * H + j] = f.heightAt(x0 + i * step, z0 + j * step);
    const land = (i, j) => hs[i * H + j] > I.SEA_Y + 0.6;
    const si = Math.round((f.VX - x0) / step), sj = Math.round((f.VZ - z0) / step);
    const gi = Math.round((P.x - x0) / step), gj = Math.round((P.z - z0) / step);
    assert.ok(land(si, sj) && land(gi, gj));
    const seen = new Uint8Array(W * H);
    const q = [si * H + sj];
    seen[q[0]] = 1;
    while (q.length) {
      const c = q.pop();
      const i = Math.floor(c / H), j = c % H;
      for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const x = i + a, y = j + b;
        if (x < 0 || y < 0 || x >= W || y >= H) continue;
        const k = x * H + y;
        if (seen[k] || !land(x, y)) continue;
        seen[k] = 1;
        q.push(k);
      }
    }
    assert.equal(seen[gi * H + gj], 1, "no land path from the village to the peak");
  });
});

describe("NUM-63 summit pose: one foot up on a rock, sword out", () => {
  const S = T.SUMMIT_POSE;
  it("left foot raised, sword out in hand", () => {
    assert.equal(S.raisedFoot, "left");
    assert.equal(S.holding, "sword");
    assert.equal(S.swordOut, true);
  });
  it("all joint angles are finite and within a natural range", () => {
    const all = [...S.torso, ...S.head, ...S.arm.flat(), ...S.fore.flat(), ...S.hand.flat(), ...S.leg.flat(), ...S.shin.flat(), ...S.boot.flat()];
    for (const v of all) assert.ok(Number.isFinite(v) && Math.abs(v) <= Math.PI, "angle " + v);
  });
  it("the raised (left) thigh comes up forward and its knee bends; the right leg stays down", () => {
    assert.ok(S.leg[0][0] > 1.0, "left thigh up " + S.leg[0][0]);
    assert.ok(S.shin[0][0] < -0.8, "left knee bent " + S.shin[0][0]);
    assert.ok(Math.abs(S.leg[1][0]) < 0.4, "right leg down " + S.leg[1][0]);
    assert.ok(S.leg[0][0] - S.leg[1][0] > 1.0);
  });
  it("the rig applies the pose only on the title, and the title puts the hero state back after", () => {
    const rig = read("src/game/world3d/people/heroProposal.tsx");
    assert.match(rig, /if \(live\.titlePose\) applySummitPose\(J, dtFrame\);/);
    assert.match(read("src/game/world3d/live.ts"), /titlePose: false,/);
    const scene = read("src/game/screens/TitlePeak.tsx");
    assert.match(scene, /<N64Hero preview \/>/); // NUM-93: own hero, classic outfit
    assert.match(scene, /live\.holding = "sword";/);
    assert.match(scene, /live\.titlePose = false;/);
    assert.match(scene, /<FootRock \/>/);
  });
});

describe("NUM-63 live 3D title is primary, opening stays clean", () => {
  const ride = read("src/game/screens/TitleRide.tsx");
  const scene = read("src/game/screens/TitlePeak.tsx");
  const data = read("src/game/world3d/titlePeak.ts");

  it("the live 3D peak scene shows by default; the painting is only the no-WebGL fallback", () => {
    assert.match(ride, /import \{ TitlePeakScene \} from "\.\/TitlePeak";/);
    assert.match(ride, /\{live3d \? \(\s*<>\s*<TitlePeakScene/);
    assert.match(ride, /useState\(liveTitleOk\)/);
    const live = ride.indexOf("<TitlePeakScene");
    const img = ride.indexOf("<img src={PEAK_SRC}");
    assert.ok(live > 0 && img > live, "image only in the fallback branch");
    assert.match(ride, /has\("paintedtitle"\)/);
  });

  it("logo stays in the upper-right sky; painterly finish reused", () => {
    assert.match(ride, /justify-start px-6 pt-\[11%\] pr-\[9%\]/);
    assert.match(scene, /<PainterlyFinish /);
    assert.match(scene, /PAINT_GRADE/);
  });

  it("no Dad / battle opening came back", () => {
    assert.equal(existsSync(new URL("../src/game/intro/DadBattle.tsx", import.meta.url)), false);
    for (const src of [ride, scene, data, read("src/game/screens/TitleScreen.tsx")]) assert.doesNotMatch(src, /DadBattle|battleCrowd|phase === "dad"|RideCanvas/);
    const screen = read("src/game/screens/TitleScreen.tsx");
    const after = screen.slice(screen.indexOf("function goAfterStory()"));
    assert.match(after.slice(0, 300), /setPhase\("hero"\)/);
  });

  it("no spoiler words in the title files", () => {
    for (const src of [scene, data]) assert.doesNotMatch(src, /castle|tower|ladder|malverak/i);
  });

  it("iPad budget: one land mesh, capped triangles and trees, no shadows or custom shaders", () => {
    const low = T.buildTitleLand(T.titleGround, 1500);
    const high = T.buildTitleLand(T.titleGround, 2600);
    assert.ok(low.idx.length / 3 <= 14000, "triangles " + low.idx.length / 3);
    assert.ok(low.trees.length <= 1500 && high.trees.length <= 2600);
    assert.ok(low.trees.length > 300, "trees far below: " + low.trees.length);
    assert.doesNotMatch(scene, /shadowMap|castShadow|<shaderMaterial|onBeforeCompile|EffectComposer/);
  });
});
