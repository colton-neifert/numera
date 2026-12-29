import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import * as THREE from "three";
import { registerHooks } from "node:module";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

// Resolve the same extensionless TypeScript imports that the game bundler uses.
registerHooks({
  resolve(specifier, context, nextResolve) {
    try {
      return nextResolve(specifier, context);
    } catch (error) {
      if (error?.code !== "ERR_MODULE_NOT_FOUND" || !specifier.startsWith(".") || !context.parentURL) throw error;
      for (const suffix of [".ts", ".tsx", "/index.ts", "/index.tsx"]) {
        const url = new URL(specifier + suffix, context.parentURL);
        if (url.protocol === "file:" && existsSync(fileURLToPath(url))) return nextResolve(url.href, context);
      }
      throw error;
    }
  },
});

globalThis.window ??= { location: { search: "" }, localStorage: { getItem() { return null; }, setItem() {} }, addEventListener() {} };
globalThis.localStorage ??= globalThis.window.localStorage;

const { createLookWet, stepLookWet, faceShine, dripRate, observeSplashes, DRY_SECONDS } = await import("../src/game/world3d/characterWetState.ts");
const { CharacterWetLook } = await import("../src/game/world3d/characterWetMaterial.ts");
const { CharacterDrips, MAX_DRIPS, MAX_MARKS } = await import("../src/game/world3d/characterDrips.ts");

const input = (o = {}) => ({ swim: false, wade: false, rain: false, running: false, gameplay: 0, splash: 0, ...o });
function run(s, seconds, o = {}) {
  const i = input(o);
  for (let n = 0; n < Math.round(seconds * 60); n++) stepLookWet(s, i, 1 / 60);
}

describe("visual character wetness", () => {
  it("soaks after swimming and dries over about 15-20 seconds", () => {
    const s = createLookWet();
    run(s, 1, { swim: true, gameplay: 1.4 });
    assert.equal(s.body, 1);
    assert.equal(s.legs, 1);
    const first = dripRate(s, false);
    run(s, 10);
    assert.ok(s.body > 0.35 && s.body < 0.55);
    assert.ok(dripRate(s, false) > 0 && dripRate(s, false) < first * 0.5);
    run(s, 8.1);
    assert.equal(s.body, 0);
    assert.equal(s.legs, 0);
    assert.ok(DRY_SECONDS >= 15 && DRY_SECONDS <= 20);
  });

  it("wading only wets the legs", () => {
    const s = createLookWet();
    run(s, 2, { wade: true, gameplay: 0.7 });
    assert.equal(s.legs, 1);
    assert.equal(s.body, 0);
    assert.equal(faceShine(s), 0);
    run(s, 0.2, { gameplay: 0.3 });
    assert.equal(s.body, 0);
    assert.ok(s.legs > 0.9);
  });

  it("builds wetness gradually from rain and quickly from splashes", () => {
    const rain = createLookWet();
    run(rain, 0.5, { rain: true });
    assert.ok(rain.body > 0 && rain.body < 0.3);
    run(rain, 6, { rain: true });
    assert.ok(rain.body > 0.7);
    run(rain, 18.1);
    assert.equal(rain.body, 0);

    const splash = createLookWet();
    stepLookWet(splash, input({ splash: 3, gameplay: 3 }), 1 / 60);
    // The splash soaks him within half a second, then he starts to dry.
    let peak = splash.body, peakFace = faceShine(splash);
    for (let frame = 0; frame < 30; frame++) {
      stepLookWet(splash, input(), 1 / 60);
      peak = Math.max(peak, splash.body);
      peakFace = Math.max(peakFace, faceShine(splash));
      assert.ok(splash.body >= 0 && splash.body <= 1);
    }
    assert.equal(peak, 1);
    assert.equal(peakFace, 1);
    assert.ok(splash.body > 0.95 && splash.body < 1);
  });

  it("face shine builds with sustained running and fades during rest", () => {
    const s = createLookWet();
    run(s, 1, { running: true });
    assert.equal(faceShine(s), 0);
    run(s, 3, { running: true });
    const middle = faceShine(s);
    assert.ok(middle > 0.3 && middle < 0.7);
    run(s, 4, { running: true });
    assert.equal(faceShine(s), 1);
    assert.equal(s.body, 0);
    run(s, 5);
    assert.ok(faceShine(s) > 0.4 && faceShine(s) < 0.6);
    run(s, 5.1);
    assert.equal(faceShine(s), 0);
  });

  it("does not change the gameplay wetT timer or its puzzle thresholds", () => {
    const world = readFileSync(new URL("../src/game/world3d/WorldCanvas.tsx", import.meta.url), "utf8");
    const lines = world.split("\n").map(l => l.trim()).filter(l => /live\.wetT\s*=/.test(l));
    const expected = [
      "if (wading || live.swim) live.wetT = Math.max(live.wetT, live.swim ? 1.4 : 0.7);",
      "else live.wetT = Math.max(0, live.wetT - dt * 2.2);",
    ];
    assert.deepEqual(lines, expected);
    const tick = new Function("live", "wading", "dt", expected.join("\n"));

    for (const mode of ["wade", "swim", "splash"]) {
      const plain = { wetT: mode === "splash" ? 4 : 0, swim: mode === "swim" };
      const watched = { ...plain };
      const observer = observeSplashes(watched);
      const visual = createLookWet();
      for (let frame = 0; frame < 180; frame++) {
        const dt = 1 / 60;
        const inWater = frame < 30 && mode !== "splash";
        plain.swim = watched.swim = inWater && mode === "swim";
        if (frame === 0 && mode === "splash") {
          // Reset through the normal countdown handling, then apply a gameplay splash.
          plain.wetT = 0;
          watched.wetT = 0;
          plain.wetT = 4;
          watched.wetT = 4;
        }
        tick(plain, inWater && mode === "wade", dt);
        tick(watched, inWater && mode === "wade", dt);
        stepLookWet(visual, input({
          swim: watched.swim, wade: inWater && mode === "wade",
          gameplay: watched.wetT, splash: observer.pending,
        }), dt);
        observer.pending = 0;
        assert.equal(watched.wetT, plain.wetT);
        if (frame === 30 && mode !== "splash") assert.ok(Math.abs(plain.wetT - ((mode === "swim" ? 1.4 : 0.7) - dt * 2.2)) < 1e-9);
        if (frame === 150) assert.equal(plain.wetT, 0);
      }
      assert.ok(mode === "wade" ? visual.legs > 0.8 : visual.body > 0.8, "visual wetness outlasts the gameplay timer");
      observer.stop();
      assert.deepEqual(Object.getOwnPropertyDescriptor(watched, "wetT"), Object.getOwnPropertyDescriptor(plain, "wetT"));
    }
    for (const file of ["characterWetState.ts", "characterWetMaterial.ts", "CharacterWetness.tsx", "characterDrips.ts"]) {
      const src = readFileSync(new URL("../src/game/world3d/" + file, import.meta.url), "utf8");
      assert.doesNotMatch(src, /live\.wetT\s*(?:[+*/-]?=)[^=]/);
    }
    const spark = readFileSync(new URL("../src/game/world3d/sparkPlay.tsx", import.meta.url), "utf8");
    assert.match(spark, /live\.wetT > 0\.6/);
  });
});

function material(color, key) {
  const m = new THREE.MeshLambertMaterial({ color });
  m.onBeforeCompile = () => {};
  m.customProgramCacheKey = () => key;
  return m;
}

describe("per-character wet materials and drip pools", () => {
  it("clones materials independently and restores the unchanged originals", () => {
    const cloth = material("#bc965f", "pro-cloth");
    const skin = material("#f0c6a6", "pro-skin");
    const originalCompile = cloth.onBeforeCompile;
    const geo = new THREE.BoxGeometry(0.2, 0.3, 0.2);

    function character() {
      const root = new THREE.Group();
      root.userData.heroRoot = true;
      const body = new THREE.Group(); body.name = "nhRoot"; root.add(body);
      const head = new THREE.Group(); body.add(head);
      const mount = new THREE.Group(); mount.name = "nhHeadMount"; head.add(mount);
      const face = new THREE.Mesh(geo, skin); head.add(face);
      const shirt = new THREE.Mesh(geo, cloth); body.add(shirt);
      const leg = new THREE.Group(); leg.name = "nhLeg0"; body.add(leg);
      const shin = new THREE.Group(); shin.name = "nhShin0"; leg.add(shin);
      const trouser = new THREE.Mesh(geo, cloth); shin.add(trouser);
      return { root, face, shirt, trouser };
    }
    const a = character(), b = character();
    const la = new CharacterWetLook(a.root, true);
    const lb = new CharacterWetLook(b.root, true);
    la.state.body = la.state.legs = 1;
    la.refresh(); la.update();
    lb.refresh(); lb.update();
    assert.notEqual(a.shirt.material, cloth);
    assert.notEqual(a.face.material, skin);
    assert.notEqual(a.shirt.material, a.trouser.material);
    assert.equal(b.shirt.material, cloth);
    assert.equal(cloth.color.getHexString(), "bc965f");
    assert.equal(cloth.onBeforeCompile, originalCompile);

    lb.state.sweat = 1;
    lb.refresh(); lb.update();
    assert.notEqual(b.shirt.material, a.shirt.material);
    assert.notEqual(b.face.material, a.face.material);

    const shader = { uniforms: {}, vertexShader: "#include <common>\n#include <project_vertex>", fragmentShader: "#include <common>\n#include <color_fragment>\n#include <emissivemap_fragment>" };
    a.face.material.onBeforeCompile(shader, null);
    assert.equal(shader.uniforms.uCwWet, la.uniforms.uCwWet);
    assert.match(shader.fragmentShader, /uCwWet\.z/);

    la.state.body = la.state.legs = 0;
    la.state.legs = 1;
    la.update();
    assert.equal(la.uniforms.uCwWet.value.x, 0);
    assert.equal(la.uniforms.uCwWet.value.y, 1);
    la.state.legs = 0;
    la.update();
    assert.equal(a.shirt.material, cloth);
    assert.equal(a.face.material, skin);
    assert.notEqual(b.face.material, skin);
    la.dispose(); lb.dispose();
    assert.equal(b.face.material, skin);
    geo.dispose(); cloth.dispose(); skin.dispose();
  });

  it("reuses fixed pools and leaves fading dark spots when drops land", () => {
    const p = new CharacterDrips();
    const drops = p.drops;
    for (let i = 0; i < MAX_DRIPS + 10; i++) p.emit(0, 1, 0, 0, 0, 0, 0.04);
    assert.equal(p.drops.filter(d => d.active).length, MAX_DRIPS);
    for (let i = 0; i < 90; i++) p.update(1 / 60);
    assert.equal(p.drops, drops);
    assert.equal(p.drops.filter(d => d.active).length, 0);
    assert.equal(p.marks.filter(d => d.active).length, MAX_DRIPS);
    for (let i = 0; i < 100; i++) {
      p.emit(0, 0.01, 0, 0, 0, 0, 0.04);
      p.update(0.1);
    }
    assert.ok(p.marks.filter(d => d.active).length <= MAX_MARKS);
    for (let i = 0; i < 60; i++) p.update(0.1);
    assert.equal(p.markMesh.visible, false);
    p.dispose();
  });
});
