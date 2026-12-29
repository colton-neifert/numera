import { useEffect, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { WorldId } from "../types";
import { live } from "./live";
import { heightAt } from "./field";
import { stepGroundAt, type StepGround } from "./stepGround";
import { ISLAND_ON } from "./island/islandShape";
import { inSledZone, isleSledCover, sledHeight } from "./sledShape";
import {
  HERO_PRINT_CAP,
  HERO_PRINT_STYLE,
  createHeroPrints,
  heroPrintIndoor,
  phaseFoot,
  printAlpha,
  printGround,
  type FootSide,
  type PrintGround,
} from "./heroPrintRules";

type HeroRef = { current: THREE.Object3D | null };

const state = createHeroPrints(HERO_PRINT_CAP);
const opts = { indoor: false, house: null as string | null, realm: "surface" as string | null, dungeon: false };
const track = {
  hero: null as HeroRef | null,
  world: "meadow" as WorldId,
  pending: 0,
  phase: 0,
  x: NaN,
  y: NaN,
  z: NaN,
  lastWorld: "" as string,
  house: null as string | null,
  realm: "",
  indoor: false,
  warping: false,
  boot0: null as THREE.Object3D | null,
  boot1: null as THREE.Object3D | null,
  roots: null as THREE.Object3D | null,
  matrixDirty: false,
  cleared: false,
};

const colors: Record<PrintGround, THREE.Color> = {
  sand: new THREE.Color(HERO_PRINT_STYLE.sand.color),
  snow: new THREE.Color(HERO_PRINT_STYLE.snow.color),
  dirt: new THREE.Color(HERO_PRINT_STYLE.dirt.color),
};

/** Called by Player 1 on every footfall; the print is placed later in the frame, after his pose is updated. */
export function heroFootstep(hero: HeroRef, world: WorldId, contacts = 1) {
  track.hero = hero;
  track.world = world;
  track.pending = Math.min(2, track.pending + Math.max(1, contacts));
  track.phase = live.footPhase;
}

/** Player 1 calls this as soon as a warp is applied, including short warps. */
export function clearHeroFootprints() {
  track.pending = 0;
  track.cleared = true;
  if (state.active > 0) track.matrixDirty = true;
  state.clear();
}

const indoorArgs = { world: "meadow" as string, house: false, dungeon: false, realm: "surface" as string | null, cave: false };
function isIndoor(world: WorldId) {
  indoorArgs.world = world;
  indoorArgs.house = Boolean(live.house);
  indoorArgs.dungeon = live.dungeon;
  indoorArgs.realm = live.realm;
  indoorArgs.cave = live.cave;
  return heroPrintIndoor(indoorArgs);
}

function canPrint(world: WorldId) {
  return !isIndoor(world) && live.grounded && !live.swim && !live.climbing && !live.mounted &&
    !live.gliding && !live.hop && !live.zipping && !live.cheatFly &&
    !live.balloonRide && !live.dragonRide && !live.raftRide && !live.sled && !live.bigDaddy;
}

function groundAt(x: number, z: number, world: WorldId): StepGround {
  opts.indoor = Boolean(live.house);
  opts.house = live.house;
  opts.realm = live.realm;
  opts.dungeon = live.dungeon;
  return stepGroundAt(x, z, world, opts);
}

function onSledSnow(x: number, z: number) {
  return inSledZone(x, z) && (!ISLAND_ON || isleSledCover(x, z) > 0);
}
const sledSurface = (x: number, z: number) => sledHeight(x, z) + 0.08;
const arenaSand = () => 0.02;
let arenaFloor = 0;
const arenaOutside = () => arenaFloor;

function shown(o: THREE.Object3D, root: THREE.Object3D) {
  let c: THREE.Object3D | null = o;
  while (c && c !== root) {
    if (!c.visible) return false;
    c = c.parent;
  }
  return c === root;
}

function bootGeometry() {
  // Two separate soft patches, sole and heel, with a gap at the arch. Local +z is the toe.
  const positions: number[] = [];
  const uvs: number[] = [];
  const alphas: number[] = [];
  const indices: number[] = [];
  const rings = 5;
  const seg = 20;

  function patch(sole: boolean) {
    const base = positions.length / 3;
    const add = (x: number, z: number, alpha: number) => {
      positions.push(x, 0, z);
      uvs.push(x / 0.22 + 0.5, z / 0.36 + 0.5);
      alphas.push(alpha);
    };
    const cz = sole ? 0.065 : -0.108;
    const rz = sole ? 0.112 : 0.066;
    const rx = sole ? 0.108 : 0.087;
    add(sole ? 0.004 : 0, cz, 1);
    for (let r = 1; r <= rings; r++) {
      const t = r / rings;
      for (let s = 0; s < seg; s++) {
        const a = (s / seg) * Math.PI * 2;
        const lz = Math.cos(a) * t;
        const lx = Math.sin(a) * t;
        // Broad toes taper toward the arch.
        const taper = sole ? 0.84 + 0.14 * lz : 1;
        const x = lx * rx * (sole ? taper : 1) + (sole ? 0.008 * lz + 0.004 : 0);
        const z = cz + lz * rz;
        const edge = t <= 0.6 ? 0 : (t - 0.6) / 0.4;
        const fade = 1 - edge * edge * (3 - 2 * edge);
        add(x, z, fade * (1 - 0.12 * t));
      }
    }
    for (let s = 0; s < seg; s++) {
      const n = (s + 1) % seg;
      indices.push(base, base + 1 + n, base + 1 + s);
    }
    for (let r = 1; r < rings; r++) {
      const inner = base + 1 + (r - 1) * seg;
      const outer = base + 1 + r * seg;
      for (let s = 0; s < seg; s++) {
        const n = (s + 1) % seg;
        indices.push(inner + s, inner + n, outer + s);
        indices.push(inner + n, outer + n, outer + s);
      }
    }
  }
  patch(true);
  patch(false);
  const g = new THREE.BufferGeometry();
  const normals = new Float32Array(positions.length);
  for (let i = 1; i < normals.length; i += 3) normals[i] = 1;
  g.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute("normal", new THREE.BufferAttribute(normals, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  g.setAttribute("printEdge", new THREE.Float32BufferAttribute(alphas, 1));
  g.setIndex(indices);
  return g;
}

function makeMaterial() {
  const m = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    depthWrite: false,
    depthTest: true,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -4,
    side: THREE.DoubleSide,
    fog: true,
  });
  m.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nattribute float printEdge;\nattribute float printFade;\nvarying float vPrintAlpha;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvPrintAlpha = printEdge * printFade;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying float vPrintAlpha;")
      .replace("#include <color_fragment>", "#include <color_fragment>\ndiffuseColor.a *= vPrintAlpha;");
  };
  m.customProgramCacheKey = () => "hero-footprints-v1";
  return m;
}

function createResources() {
  const geometry = bootGeometry();
  const fades = new THREE.InstancedBufferAttribute(new Float32Array(HERO_PRINT_CAP), 1);
  fades.setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute("printFade", fades);
  const material = makeMaterial();
  const mesh = new THREE.InstancedMesh(geometry, material, HERO_PRINT_CAP);
  mesh.name = "heroFootprints";
  mesh.userData.noCull = true;
  mesh.userData.noCamHit = true;
  mesh.userData.noCamFade = true;
  mesh.frustumCulled = false;
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  mesh.renderOrder = 1;
  mesh.visible = false;
  mesh.raycast = () => {};
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  matrix.makeScale(0, 0, 0);
  for (let i = 0; i < HERO_PRINT_CAP; i++) {
    mesh.setMatrixAt(i, matrix);
    mesh.setColorAt(i, colors.sand);
  }
  if (mesh.instanceColor) mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
  return { mesh, geometry, material, fades };
}

const matrix = new THREE.Matrix4();
const normal = new THREE.Vector3();
const forward = new THREE.Vector3();
const right = new THREE.Vector3();
const a = new THREE.Vector3();
const b = new THREE.Vector3();

function writePrint(mesh: THREE.InstancedMesh, i: number) {
  const p = state.prints[i]!;
  const e = matrix.elements;
  if (!p.active) {
    matrix.makeScale(0, 0, 0);
  } else {
    normal.set(p.nx, p.ny, p.nz);
    forward.set(Math.sin(p.yaw), 0, Math.cos(p.yaw));
    forward.addScaledVector(normal, -forward.dot(normal)).normalize();
    right.crossVectors(normal, forward).normalize();
    // Mirroring the left print makes an asymmetric left and right pair.
    {
      const s = p.scale;
      e[0] = right.x * s * p.side;
      e[1] = right.y * s * p.side;
      e[2] = right.z * s * p.side;
      e[3] = 0;
      e[4] = normal.x;
      e[5] = normal.y;
      e[6] = normal.z;
      e[7] = 0;
      e[8] = forward.x * s;
      e[9] = forward.y * s;
      e[10] = forward.z * s;
      e[11] = 0;
      e[12] = p.x;
      e[13] = p.y;
      e[14] = p.z;
      e[15] = 1;
    }
  }
  mesh.setMatrixAt(i, matrix);
  mesh.setColorAt(i, colors[p.ground]);
}

function findBoots(root: THREE.Object3D) {
  if (track.roots === root && track.boot0 && track.boot1 && shown(track.boot0, root) && shown(track.boot1, root)) return;
  track.roots = root;
  track.boot0 = null;
  track.boot1 = null;
  root.traverse(findBoot);
}
function findBoot(o: THREE.Object3D) {
  const root = track.roots;
  if (!root) return;
  if (o.name === "nhBoot0") {
    if (!track.boot0 || shown(o, root)) track.boot0 = o;
  } else if (o.name === "nhBoot1") {
    if (!track.boot1 || shown(o, root)) track.boot1 = o;
  }
}

function surfaceAt(x: number, z: number, world: WorldId) {
  if (world === "arena") return 0.02;
  if (onSledSnow(x, z)) return sledSurface(x, z);
  return heightAt(x, z);
}

function placePrints(mesh: THREE.InstancedMesh, world: WorldId) {
  const count = track.pending;
  track.pending = 0;
  if (!canPrint(world)) return;
  const hero = track.hero?.current ?? null;
  let have = false;
  if (hero) {
    findBoots(hero);
    const b0 = track.boot0;
    const b1 = track.boot1;
    if (b0 && b1 && shown(b0, hero) && shown(b1, hero)) {
      b0.updateWorldMatrix(true, false);
      b1.updateWorldMatrix(true, false);
      a.setFromMatrixPosition(b0.matrixWorld);
      b.setFromMatrixPosition(b1.matrixWorld);
      have = Number.isFinite(a.x + a.y + a.z + b.x + b.y + b.z) &&
        (a.x - live.x) ** 2 + (a.z - live.z) ** 2 < 4 &&
        (b.x - live.x) ** 2 + (b.z - live.z) ** 2 < 4;
    }
  }

  for (let n = 0; n < count; n++) {
    let side: FootSide;
    if (have) {
      // Compare boots relative to the ground under them, so a slope doesn't always favour the downhill foot.
      const ha = a.y - surfaceAt(a.x, a.z, world);
      const hb = b.y - surfaceAt(b.x, b.z, world);
      if (Math.abs(ha - hb) > 0.005) side = ha < hb ? -1 : 1;
      else side = state.lastSide === 0 ? phaseFoot(track.phase) : state.lastSide === -1 ? 1 : -1;
    } else {
      side = state.lastSide === 0 ? phaseFoot(track.phase) : state.lastSide === -1 ? 1 : -1;
    }
    if (count === 2 && n === 1) side = state.lastSide === -1 ? 1 : -1;
    state.lastSide = side;

    let x: number;
    let z: number;
    if (have) {
      const boot = side === -1 ? a : b;
      x = boot.x;
      z = boot.z;
    } else {
      // Character's right is (-cos yaw, sin yaw) for forward (sin yaw, cos yaw).
      x = live.x - Math.cos(live.yaw) * side * 0.14;
      z = live.z + Math.sin(live.yaw) * side * 0.14;
    }

    const kind = groundAt(x, z, world);
    if (!printGround(kind)) continue;
    let height: (x: number, z: number) => number = heightAt;
    if (world === "arena") {
      if (kind === "sand") height = arenaSand;
      else {
        arenaFloor = live.y;
        height = arenaOutside;
      }
    } else if (kind === "snow" && onSledSnow(x, z)) {
      height = sledSurface;
    }
    const y = height(x, z);
    // Standing on a crate, rock or other raised prop: don't stamp the terrain far below.
    if (!Number.isFinite(y) || Math.abs(live.y - y) > 0.85) continue;
    let scale = 1;
    if (hero) {
      const e = hero.matrixWorld.elements;
      const s = Math.sqrt(e[0]! * e[0]! + e[1]! * e[1]! + e[2]! * e[2]!);
      if (s > 0.4 && s < 2.5) scale = s;
    }
    const i = state.add(kind, side, x, z, live.yaw, height, scale);
    if (i >= 0) {
      writePrint(mesh, i);
      track.matrixDirty = true;
    }
  }
}

/** Player 1's soft, fading boot prints. One instanced draw for all 60. */
export function HeroFootprints({ worldId }: { worldId: WorldId }) {
  const res = useMemo(createResources, []);

  useEffect(() => {
    return () => {
      clearHeroFootprints();
      res.mesh.dispose();
      res.geometry.dispose();
      res.material.dispose();
      track.hero = null;
      track.boot0 = track.boot1 = null;
      track.roots = null;
      track.lastWorld = "";
      track.x = NaN;
      track.pending = 0;
    };
  }, [res]);

  useFrame((_, dt) => {
    const mesh = res.mesh;
    const world = worldId;
    // Cheap discontinuity checks only. No allocations and no ground lookups.
    const inside = Boolean(live.house) || live.dungeon || live.cave ||
      (world !== "meadow" && world !== "arena") || Boolean(live.realm && live.realm !== "surface");
    const dx = live.x - track.x;
    const dz = live.z - track.z;
    const dy = live.y - track.y;
    if (
      track.lastWorld !== world ||
      (inside && !track.indoor) ||
      (Boolean(live.warp) && !track.warping) ||
      track.house !== live.house ||
      track.realm !== live.realm ||
      dx * dx + dz * dz > 16 ||
      Math.abs(dy) > 6
    ) {
      if (track.lastWorld !== "") clearHeroFootprints();
      track.lastWorld = world;
      track.house = live.house;
      track.realm = live.realm;
    }
    track.indoor = inside;
    track.warping = Boolean(live.warp);
    track.x = live.x;
    track.y = live.y;
    track.z = live.z;

    if (state.active === 0 && track.pending === 0 && !track.matrixDirty && !track.cleared) return;

    if (track.cleared) {
      matrix.makeScale(0, 0, 0);
      for (let i = 0; i < HERO_PRINT_CAP; i++) mesh.setMatrixAt(i, matrix);
      track.matrixDirty = true;
    }
    if (!live.paused && state.active > 0) {
      // Age prints that existed before this frame; new prints start at age zero.
      state.advance(dt);
    }
    if (track.pending > 0) {
      if (inside) track.pending = 0;
      else placePrints(mesh, world);
    }
    const f = res.fades.array as Float32Array;
    for (let i = 0; i < state.used; i++) {
      const p = state.prints[i]!;
      f[i] = p.active ? printAlpha(p.age, p.life, p.strength) : 0;
    }
    if (state.active === 0) f.fill(0);
    res.fades.needsUpdate = true;
    if (track.matrixDirty) {
      // A clear leaves no used entries; zero every old matrix once.
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
    mesh.visible = state.active > 0;
    track.matrixDirty = false;
    track.cleared = false;
  });

  return <primitive object={res.mesh} dispose={null} />;
}
