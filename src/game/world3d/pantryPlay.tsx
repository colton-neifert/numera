// Run 157 PANTRY (Payton: bananas, flowers and cooked foods for the backpack). Banana plants and sweet-flower
// clumps you pick with F (they grow back), and cook fires (one by the hero's tree, one by Oakstead's fire pit)
// where the Cook panel turns raw food into better food. All small static meshes, mounted only when near.
import { useFrame } from "@react-three/fiber";
import { useLayoutEffect, useMemo, useRef, type ReactNode } from "react";
import * as THREE from "three";
import { sfx } from "../audio";
import { useGame } from "../store";
import { heightAt, vPull, VX, VZ } from "./field";
import { live } from "./live";
import { GRAB_T } from "./grabPose";
import { offerPickup } from "../groundPickup";
import { Near } from "./nearMount";
import { Flame } from "./actors";
import { sparkSpots } from "./sparkSpotsRegistry";
import { FIRE_PIT } from "./village";
import { LushTree } from "./lush/trees";
import { treeMaterial } from "./lush/trees";
import { leafAtlas, shrubGeo } from "./lush/treeKit";
import { palmTrunkGeo, palmFrondsGeo, bananaBunchGeo, trunkAt } from "./bananaPalm";
import { FOREST } from "./forestPocket";
import { RUIN_TOWER } from "./landmarks";
import { HOLLOW_OAK, LOOKOUT } from "./northFields";
import { SLED_GATE } from "./sledHill";
import { BONES } from "./worldEvents";

// Home-wood spots were picked clear of the inner trunks, the great oak, the home tree, both logs and the spawn
// (probe in Run 157: 1.9 m+ clear on every side).
// The foraging plants keep the spots they were picked for before the campsite moved.
const FORAGE_AT = vPull(VX, VZ + 8);
export const BANANAS = [
  { x: FOREST.x - 6.5, z: FOREST.z + 11.5, yaw: 0.4 },
  { x: FOREST.x + 8.5, z: FOREST.z - 11, yaw: 2.1 },
  { x: FORAGE_AT.x - 9.5, z: FORAGE_AT.z + 5.5, yaw: 1.2 },
];
export const FLOWERS = [
  { x: FOREST.x + 2.5, z: FOREST.z + 11.5 },
  { x: FOREST.x + 8.5, z: FOREST.z + 7 },
  { x: FORAGE_AT.x + 6.5, z: FORAGE_AT.z + 6 },
  { x: FORAGE_AT.x - 6.5, z: FORAGE_AT.z + 8.5 },
];
/** Run 157 HEARTFRUIT (Payton): exactly five rare heartfruit bushes in the whole game, one per area, each tucked
 *  out of the way. Hint: a faint pink glow and a sweet smell when you are close. Regrow slowly. */
export const HEARTFRUITS = [
  { x: RUIN_TOWER.x - 3.2, z: RUIN_TOWER.z - 3.4 },
  { x: HOLLOW_OAK.x + 0.4, z: HOLLOW_OAK.z - 3.6 },
  { x: BONES.x - 2.6, z: BONES.z + 2.2 },
  // Tucked between two pines west of the lookout, and in the trees behind the sled gate (probe-picked clearings).
  { x: LOOKOUT.x - 15.2, z: LOOKOUT.z + 4.2 },
  { x: SLED_GATE.x + 3.6, z: SLED_GATE.z + 9.0 },
];
const HEARTFRUIT_REGROW = 900;
export const COOK_FIRES = [
  { x: FOREST.x + 11.5, z: FOREST.z - 0.5, name: "Home cook fire" },
  { x: FIRE_PIT.x, z: FIRE_PIT.z, name: "Oakstead cook pot" },
];
const BANANA_REGROW = 90;
const FLOWER_REGROW = 60;
const PICK_R = 1.7;
const COOK_R = 2.4;

/** Seconds until each plant / clump is ready again (0 = ready). Not saved: everything is ripe on a fresh load. */
export const pantryState = {
  banana: BANANAS.map(() => 0),
  flower: FLOWERS.map(() => 0),
  heartfruit: HEARTFRUITS.map(() => 0),
  ver: 0,
};

// Run 346: ripe plants twinkle now and then, like every other pickup.
BANANAS.forEach((b, i) => sparkSpots.push({ x: b.x, z: b.z, y: heightAt(b.x, b.z) + 1.9, ready: () => pantryState.banana[i] === 0 }));
FLOWERS.forEach((f, i) => sparkSpots.push({ x: f.x, z: f.z, y: heightAt(f.x, f.z) + 0.55, ready: () => pantryState.flower[i] === 0 }));
HEARTFRUITS.forEach((f, i) => sparkSpots.push({ x: f.x, z: f.z, y: heightAt(f.x, f.z) + 0.9, ready: () => pantryState.heartfruit[i] === 0 }));

if (typeof window !== "undefined") (window as unknown as { __sparkSpots?: () => { x: number; y: number; z: number; ready: boolean }[] }).__sparkSpots = () => sparkSpots.map((s) => ({ x: s.x, y: s.y, z: s.z, ready: s.ready() }));

function say(text: string, ms = 2200) {
  live.banner = text;
  live.bannerMs = ms;
}

/** NUM-80: take the nearby plant (called when the action button is pressed by the ground-pickup prompt). */
function takePantry(pick: "banana" | "flower" | "heartfruit", pi: number) {
  if (pick === "banana") {
    const n = 2;
    useGame.getState().addPantry("banana", n);
    pantryState.banana[pi] = BANANA_REGROW;
    pantryState.ver++;
    const b = BANANAS[pi]!;
    sfx.pick();
    live.grabT = GRAB_T;
    say(`${n} bananas! Cook them for more.`);
  } else if (pick === "flower") {
    useGame.getState().addPantry("flower", 1);
    pantryState.flower[pi] = FLOWER_REGROW;
    pantryState.ver++;
    const f = FLOWERS[pi]!;
    sfx.pick();
    live.grabT = GRAB_T;
    say("A sweet flower! Brew it into tea on a fire.");
  } else if (pick === "heartfruit") {
    useGame.getState().addPantry("heartfruit", 1);
    pantryState.heartfruit[pi] = HEARTFRUIT_REGROW;
    pantryState.ver++;
    const f = HEARTFRUITS[pi]!;
    sfx.pick();
    live.grabT = GRAB_T;
    say("A Heartfruit! So rare. It's in your backpack.", 2800);

  }
}

/** Called from the play loop. `talk` is the F / chip press this frame. */
export function stepPantry(dt: number, talk: boolean) {
  let ch = false;
  for (const k of ["banana", "flower", "heartfruit"] as const) {
    const a = pantryState[k];
    for (let i = 0; i < a.length; i++)
      if (a[i]! > 0) {
        a[i] = Math.max(0, a[i]! - dt);
        if (a[i] === 0) ch = true;
      }
  }
  if (ch) pantryState.ver++;
  const free = !live.house && !live.mounted && !live.swim && live.realm === "surface" && !live.realmWarp;
  let pick: "banana" | "flower" | "heartfruit" | null = null;
  let pi = -1;
  let cook = -1;
  if (free) {
    BANANAS.forEach((b, i) => {
      if (pick || pantryState.banana[i]! > 0) return;
      if (Math.hypot(live.x - b.x, live.z - b.z) < PICK_R + 0.4) {
        pick = "banana";
        pi = i;
      }
    });
    FLOWERS.forEach((f, i) => {
      if (pick || pantryState.flower[i]! > 0) return;
      if (Math.hypot(live.x - f.x, live.z - f.z) < PICK_R) {
        pick = "flower";
        pi = i;
      }
    });
    HEARTFRUITS.forEach((f, i) => {
      if (pantryState.heartfruit[i]! > 0) return;
      const d = Math.hypot(live.x - f.x, live.z - f.z);
      if (!pick && d < PICK_R) {
        pick = "heartfruit";
        pi = i;
      } else if (d < 9 && !live.listen) live.listen = "Something smells sweet nearby.";
    });
    COOK_FIRES.forEach((c, i) => {
      if (cook < 0 && Math.hypot(live.x - c.x, live.z - c.z) < COOK_R) cook = i;
    });
  }
  live.nearPick = pick;
  live.nearCookFire = cook;
  // NUM-80: plants are picked with the action button through the ground-pickup prompt (Xbox A included). The press
  // reaches it as the controller's spare press, so one press picks one thing.
  if (pick && !live.nearNpc) {
    const spots = pick === "banana" ? BANANAS : pick === "flower" ? FLOWERS : HEARTFRUITS;
    const at = spots[pi]!;
    const kind = pick, idx = pi;
    offerPickup({
      key: "pantry-" + kind + "-" + idx,
      x: at.x,
      z: at.z,
      r: kind === "banana" ? PICK_R + 0.4 : PICK_R,
      verb: "Pick",
      name: kind === "banana" ? "Bananas" : kind === "flower" ? "Flower" : "Heartfruit",
      take: () => takePantry(kind, idx),
    });
  }
  if (!talk || live.nearNpc) return;
  if (cook >= 0 && !pick) {
    live.cookOpen = true;
  }
}

const mat = (c: string) => new THREE.MeshLambertMaterial({ color: c, flatShading: true });
// NUM-88: shared sculpted banana-palm parts (bananaPalm.ts), smooth-shaded with vertex colours.
const PTRUNK = palmTrunkGeo();
const PFRONDS = palmFrondsGeo();
const PBUNCH = bananaBunchGeo();
const VBUNCH = bananaBunchGeo();

/** NUM-11 (Kal): the little village gets no weird banana plant. Its banana spot grows a normal leafy village
 *  tree instead, with the banana bunch hanging from a low branch (still picked the same way). */
export const VILLAGE_BANANA = 2;

function BananaPlant({ x, z, yaw, i }: { x: number; z: number; yaw: number; i: number }) {
  const y = heightAt(x, z);
  const bunch = useRef<THREE.Group>(null);
  const m = useMemo(() => ({ trunk: mat("#7a6a3a"), leaf: mat("#4f8a3a"), leaf2: mat("#3f7430"), fruit: mat("#f0cc3a"), stem: mat("#5a4a22"), palm: new THREE.MeshLambertMaterial({ vertexColors: true }) }), []);
  useFrame(() => {
    if (bunch.current) bunch.current.visible = pantryState.banana[i] === 0;
  });
  if (i === VILLAGE_BANANA) {
    return (
      <group position={[x, y, z]} rotation={[0, yaw, 0]} name="villageBananaTree">
        <LushTree kind="oak" variant={3} solid={false} position={[0, -0.1, 0]} scale={1.0} />
        <group ref={bunch} position={[0.62, 2.3, 0.18]}>
          {/* NUM-88: curved bananas hanging from the low branch */}
          <mesh geometry={VBUNCH} material={m.fruit} castShadow />
        </group>
      </group>
    );
  }
  const top = trunkAt(1);
  return (
    <group position={[x, y, z]} rotation={[0, yaw, 0]} name="bananaPalm">
      {/* NUM-88 BANANA_PALM (Kal): curved tapered trunk, arched feathered fronds, curved banana bunch */}
      <mesh geometry={PTRUNK} material={m.palm} castShadow receiveShadow />
      <mesh geometry={PFRONDS} material={m.palm} castShadow />
      <group ref={bunch} position={[top[0] + 0.22, top[1] - 0.02, top[2] + 0.05]}>
        <mesh geometry={PBUNCH} material={m.palm} castShadow />
      </group>
    </group>
  );
}

function FlowerClump({ x, z, i }: { x: number; z: number; i: number }) {
  const y = heightAt(x, z);
  const g = useRef<THREE.Group>(null);
  const m = useMemo(() => ({ stem: mat("#3d6a32"), petal: new THREE.MeshLambertMaterial({ color: "#ff9ccc", emissive: "#6a2040", flatShading: true }), mid: new THREE.MeshLambertMaterial({ color: "#ffe066", emissive: "#5a4000", flatShading: true }) }), []);
  useFrame(() => {
    if (g.current) g.current.visible = pantryState.flower[i] === 0;
  });
  const spots = [
    [0, 0, 0.5],
    [0.28, 0.2, 0.38],
    [-0.22, 0.25, 0.42],
    [0.1, -0.3, 0.34],
  ] as const;
  return (
    <group ref={g} position={[x, y, z]} scale={1.45}>
      {spots.map(([dx, dz, h], k) => (
        <group key={k} position={[dx, 0, dz]}>
          <mesh position={[0, h / 2, 0]} material={m.stem}>
            <cylinderGeometry args={[0.02, 0.025, h, 4]} />
          </mesh>
          <mesh position={[0, h, 0]} material={m.petal} castShadow>
            <dodecahedronGeometry args={[0.11, 0]} />
          </mesh>
          <mesh position={[0, h + 0.07, 0]} material={m.mid}>
            <dodecahedronGeometry args={[0.05, 0]} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

const heartTime = { value: 0 };
const heartArtCache: Partial<Record<"high" | "lite", ReturnType<typeof makeHeartfruitArt>>> = {};

type HeartPiece = { geo: THREE.BufferGeometry; matrix: THREE.Matrix4; anchor: THREE.Vector3; normal: THREE.Vector3; sway: number };

/** All fruit or all stems in one draw call. Each fruit moves with the leaf it grows from. */
function heartMerge(parts: HeartPiece[]) {
  let count = 0;
  const flat = parts.map((p) => {
    const g = p.geo.index ? p.geo.toNonIndexed() : p.geo.clone();
    g.applyMatrix4(p.matrix);
    count += g.getAttribute("position").count;
    return { ...p, geo: g };
  });
  const pos = new Float32Array(count * 3), nrm = new Float32Array(count * 3);
  const anchor = new Float32Array(count * 3), leafN = new Float32Array(count * 3), sway = new Float32Array(count);
  let at = 0;
  for (const p of flat) {
    const g = p.geo, n = g.getAttribute("position").count;
    pos.set(g.getAttribute("position").array as Float32Array, at * 3);
    nrm.set(g.getAttribute("normal").array as Float32Array, at * 3);
    for (let j = 0; j < n; j++) {
      p.anchor.toArray(anchor, (at + j) * 3);
      p.normal.toArray(leafN, (at + j) * 3);
      sway[at + j] = p.sway;
    }
    at += n;
    g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  out.setAttribute("normal", new THREE.BufferAttribute(nrm, 3));
  out.setAttribute("aAnchor", new THREE.BufferAttribute(anchor, 3));
  out.setAttribute("aLeafNormal", new THREE.BufferAttribute(leafN, 3));
  out.setAttribute("aLeafSway", new THREE.BufferAttribute(sway, 1));
  out.computeBoundingSphere();
  if (out.boundingSphere) out.boundingSphere.radius += 0.15;
  return out;
}

function makeHeartfruitArt(lite: boolean) {
  const leaves = shrubGeo(2, lite);
  leaves.scale(0.58, 0.58, 0.58);
  const probeMat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
  const probe = new THREE.Mesh(leaves, probeMat);
  const atlas = leafAtlas();
  const cv = atlas?.image as HTMLCanvasElement | undefined;
  const pixels = cv?.getContext("2d")?.getImageData(0, 0, cv.width, cv.height).data;
  const bark = leaves.getAttribute("aBark");
  const opaque = (h: THREE.Intersection) => {
    if (!h.face || bark.getZ(h.face.a) > 0.5 || !h.uv) return false;
    if (!pixels || !cv) return true;
    const x = Math.min(cv.width - 1, Math.max(0, Math.floor(h.uv.x * cv.width)));
    const y = Math.min(cv.height - 1, Math.max(0, Math.floor((1 - h.uv.y) * cv.height)));
    return pixels[(y * cv.width + x) * 4 + 3]! >= 0.42 * 255;
  };

  // Small heart-shaped fruit, a rounded pair of lobes tapering to a soft point.
  const shape = new THREE.Shape();
  shape.moveTo(0, -0.065);
  shape.bezierCurveTo(-0.025, -0.045, -0.07, -0.012, -0.068, 0.022);
  shape.bezierCurveTo(-0.066, 0.062, -0.018, 0.066, 0, 0.035);
  shape.bezierCurveTo(0.018, 0.066, 0.066, 0.062, 0.068, 0.022);
  shape.bezierCurveTo(0.07, -0.012, 0.025, -0.045, 0, -0.065);
  const heart = new THREE.ExtrudeGeometry(shape, { depth: 0.025, steps: 1, bevelEnabled: true, bevelSegments: 1, bevelSize: 0.012, bevelThickness: 0.018, curveSegments: 2 });
  heart.translate(0, 0, -0.0125);
  const stem = new THREE.CylinderGeometry(0.009, 0.014, 1, 4, 1, true);
  const fruits: HeartPiece[] = [], stems: HeartPiece[] = [];
  const up = new THREE.Vector3(0, 1, 0);
  const forward = new THREE.Vector3(0, 0, 1);

  // Tuck fruit into dense foliage: each spot needs leaves behind it and around it.
  const middle = new THREE.Vector3(0, 0.34, 0);
  const candidates: { hit: THREE.Intersection; dir: THREE.Vector3; depth: number; dense: number }[] = [];
  for (let j = 0; j < 144; j++) {
    const a = j * 2.399963;
    const e = 0.12 + 0.95 * ((j * 37) % 144) / 143;
    const dir = new THREE.Vector3(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e));
    const origin = middle.clone().addScaledVector(dir, 3);
    const hits = new THREE.Raycaster(origin, dir.clone().negate()).intersectObject(probe, false).filter(opaque);
    const hit = hits[0];
    if (!hit || hit.point.y < 0.24) continue;
    const point = hit.point;
    const depth = Math.hypot(point.x / 0.85, (point.y - 0.34) / 0.52, point.z / 0.8);
    if (depth < 0.42 || depth > 1.02) continue;
    const side = new THREE.Vector3(Math.cos(a), 0, -Math.sin(a));
    let dense = hits.slice(1).filter((h) => h.point.distanceTo(point) < 0.32).length;
    for (const [sx, sy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const nearbyOrigin = origin.clone().addScaledVector(side, sx * 0.12).addScaledVector(up, sy * 0.12);
      const n = new THREE.Raycaster(nearbyOrigin, dir.clone().negate()).intersectObject(probe, false).find(opaque);
      if (n && n.point.distanceTo(point) < 0.28) dense += 2;
    }
    if (dense < 8) continue;
    candidates.push({ hit, dir, depth, dense });
  }
  const chosen: typeof candidates = [];
  while (chosen.length < 9 && candidates.length) {
    let best = 0, bestScore = -Infinity;
    candidates.forEach((c, ci) => {
      const gap = chosen.length ? Math.min(...chosen.map((o) => o.hit.point.distanceTo(c.hit.point))) : 1;
      const score = Math.min(gap, 0.7) + Math.min(c.dense, 14) * 0.025 - Math.abs(c.depth - 0.72) * 0.5;
      if (score > bestScore) {
        bestScore = score;
        best = ci;
      }
    });
    chosen.push(candidates.splice(best, 1)[0]!);
  }

  for (let k = 0; k < chosen.length; k++) {
    const { hit, dir } = chosen[k]!;
    if (!hit?.face || !hit.uv) continue;
    const anchor = hit.point.clone();
    const face = hit.face;
    const weights = new THREE.Triangle(
      new THREE.Vector3().fromBufferAttribute(leaves.getAttribute("position"), face.a),
      new THREE.Vector3().fromBufferAttribute(leaves.getAttribute("position"), face.b),
      new THREE.Vector3().fromBufferAttribute(leaves.getAttribute("position"), face.c),
    );
    const bary = weights.getBarycoord(anchor, new THREE.Vector3()) ?? new THREE.Vector3(1, 0, 0);
    const sw = leaves.getAttribute("aSway"), nr = leaves.getAttribute("normal");
    const sway = sw.getX(face.a) * bary.x + sw.getX(face.b) * bary.y + sw.getX(face.c) * bary.z;
    const normal = new THREE.Vector3()
      .addScaledVector(new THREE.Vector3().fromBufferAttribute(nr, face.a), bary.x)
      .addScaledVector(new THREE.Vector3().fromBufferAttribute(nr, face.b), bary.y)
      .addScaledVector(new THREE.Vector3().fromBufferAttribute(nr, face.c), bary.z)
      .normalize();

    const size = 0.85 + (k % 4) * 0.1;
    const center = anchor.clone().addScaledVector(dir, 0.012).addScaledVector(up, -0.015);
    const turn = new THREE.Quaternion().setFromUnitVectors(forward, dir);
    const matrix = new THREE.Matrix4().compose(center, turn, new THREE.Vector3(size, size, size));
    fruits.push({ geo: heart, matrix, anchor, normal, sway });

    // Short bent stem: starts just inside the leaf and ends in the top of the fruit.
    const top = new THREE.Vector3(0, 0.032 * size, 0).applyMatrix4(matrix);
    const root = anchor.clone().addScaledVector(dir, -0.012);
    const bend = anchor.clone().addScaledVector(dir, 0.025).addScaledVector(up, 0.04);
    for (const [from, to] of [[root, bend], [bend, top]] as const) {
      const d = to.clone().sub(from);
      const q = new THREE.Quaternion().setFromUnitVectors(up, d.clone().normalize());
      const m = new THREE.Matrix4().compose(from.clone().add(to).multiplyScalar(0.5), q, new THREE.Vector3(1, d.length() + 0.008, 1));
      stems.push({ geo: stem, matrix: m, anchor, normal, sway });
    }
  }
  heart.dispose();
  stem.dispose();
  probeMat.dispose();
  return { leaves, fruit: heartMerge(fruits), stems: heartMerge(stems) };
}

function heartfruitArt(lite: boolean) {
  const key = lite ? "lite" : "high";
  return (heartArtCache[key] ??= makeHeartfruitArt(lite));
}

let heartMaterials: { fruit: THREE.MeshPhongMaterial; stem: THREE.MeshLambertMaterial } | null = null;
function heartfruitMaterials() {
  if (heartMaterials) return heartMaterials;
  const fruit = new THREE.MeshPhongMaterial({ color: "#d8183e", emissive: "#5a0818", shininess: 65, specular: "#ffb0be", side: THREE.DoubleSide });
  const stem = new THREE.MeshLambertMaterial({ color: "#5b4328" });
  for (const m of [fruit, stem]) {
    m.customProgramCacheKey = () => "heartfruit-leaf-sway";
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uHeartTime = heartTime;
      sh.vertexShader = sh.vertexShader
        .replace("#include <common>", "#include <common>\nattribute vec3 aAnchor; attribute vec3 aLeafNormal; attribute float aLeafSway; uniform float uHeartTime;")
        .replace(
          "#include <begin_vertex>",
          `#include <begin_vertex>
          {
            vec3 wp = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
            float ph = wp.x * 0.13 + wp.z * 0.17;
            float gust = sin(uHeartTime * 0.55 + wp.x * 0.045 + wp.z * 0.06) * 0.5 + 0.5;
            float s = aLeafSway * (0.03 + gust * 0.07);
            transformed.x += sin(uHeartTime * 1.3 + ph + aAnchor.y * 0.6) * s;
            transformed.z += cos(uHeartTime * 1.1 + ph * 1.3 + aAnchor.x * 0.5) * s * 0.7;
            transformed.y += sin(uHeartTime * 1.7 + ph + aAnchor.x * 0.9) * s * 0.25;
            transformed += aLeafNormal * sin(uHeartTime * 3.3 + aAnchor.x * 2.1 + aAnchor.z * 1.7 + aAnchor.y * 2.9) * aLeafSway * 0.035;
          }`,
        );
    };
  }
  heartMaterials = { fruit, stem };
  return heartMaterials;
}

function HeartfruitBush({ x, z, i }: { x: number; z: number; i: number }) {
  const y = heightAt(x, z);
  const fruit = useRef<THREE.Group>(null);
  const art = heartfruitArt(live.quality !== "high");
  const m = heartfruitMaterials();
  useFrame(({ clock }) => {
    if (!fruit.current) return;
    fruit.current.visible = pantryState.heartfruit[i] === 0;
    heartTime.value = clock.elapsedTime;
  });
  return (
    <group name={"heartfruit-" + i} position={[x, y, z]}>
      <mesh name="heartfruit-leaves" geometry={art.leaves} material={treeMaterial()} castShadow receiveShadow />
      <group ref={fruit} name="heartfruit-ripe">
        <mesh geometry={art.stems} material={m.stem} castShadow />
        <mesh geometry={art.fruit} material={m.fruit} castShadow />
      </group>
    </group>
  );
}

function CookFire({ x, z, shared = false }: { x: number; z: number; shared?: boolean }) {
  const y = heightAt(x, z);
  const m = useMemo(() => ({ rock: mat("#5e584c"), wood: mat("#4a3020"), pot: mat("#2a2a2e"), soup: mat("#b8743a") }), []);
  return (
    <group name={shared ? "green-camp-cookpot" : undefined} position={[x, y, z]}>
      {!shared && [0, 1, 2, 3, 4, 5, 6, 7].map((k) => (
        <mesh key={k} position={[Math.sin(k * 0.785) * 0.55, 0.08, Math.cos(k * 0.785) * 0.55]} material={m.rock} castShadow>
          <dodecahedronGeometry args={[0.13, 0]} />
        </mesh>
      ))}
      {[0, 2.1, 4.2].map((a, k) => (
        <mesh key={`l${k}`} position={[Math.sin(a) * 0.7, 0.7, Math.cos(a) * 0.7]} rotation={[Math.cos(a) * -0.38, 0, Math.sin(a) * 0.38]} material={m.wood} castShadow>
          <cylinderGeometry args={[0.035, 0.04, 1.5, 5]} />
        </mesh>
      ))}
      <mesh position={[0, 0.62, 0]} material={m.pot} castShadow>
        <sphereGeometry args={[0.3, 8, 6, 0, Math.PI * 2, Math.PI * 0.35, Math.PI * 0.65]} />
      </mesh>
      <mesh position={[0, 0.7, 0]} rotation={[-Math.PI / 2, 0, 0]} material={m.soup}>
        <circleGeometry args={[0.26, 10]} />
      </mesh>
      {!shared && (
        <group position={[0, 0.05, 0]}>
          <Flame scale={0.6} />
        </group>
      )}
    </group>
  );
}

/** The home wood's Isolate hides meshes far from the wood, and a just-mounted mesh still sits at the origin for a
 *  frame, so mark ours as kept (they are only mounted when near anyway). */
function Keep({ children }: { children: ReactNode }) {
  const g = useRef<THREE.Group>(null);
  useLayoutEffect(() => {
    // Children mount in the same commit, so one pass on mount marks them all.
    g.current?.traverse((o) => {
      o.userData.forestKeep = true;
    });
  }, []);
  return <group ref={g}>{children}</group>;
}

export function PantryWorld() {
  return (
    <>
      {BANANAS.map((b, i) => (
        <Near key={`b${i}`} x={b.x} z={b.z} r={46}>
          <Keep>
            <BananaPlant {...b} i={i} />
          </Keep>
        </Near>
      ))}
      {FLOWERS.map((f, i) => (
        <Near key={`f${i}`} x={f.x} z={f.z} r={34}>
          <Keep>
            <FlowerClump {...f} i={i} />
          </Keep>
        </Near>
      ))}
      {HEARTFRUITS.map((f, i) => (
        <Near key={`h${i}`} x={f.x} z={f.z} r={40}>
          <Keep>
            <HeartfruitBush {...f} i={i} />
          </Keep>
        </Near>
      ))}
      {COOK_FIRES.map((c, i) => (
        <Near key={`c${i}`} x={c.x} z={c.z} r={46}>
          <Keep>
            <CookFire x={c.x} z={c.z} shared={i === 1} />
          </Keep>
        </Near>
      ))}
    </>
  );
}
