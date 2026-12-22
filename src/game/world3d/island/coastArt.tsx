/**
 * Run 381 COAST (Payton, look-water-hud.png): the shore comes alive. Original art, no textures from any game.
 *   - Palms: curved ringed trunks with a crown of feathered fronds, in loose groves on the dry beach band, leaning
 *     toward the sea. Two shapes, instanced (two draw calls), laid out on a world grid round the hero and re-laid
 *     every 30 m, swaying a little in the vertex shader.
 *   - Birds: a few gulls circling just off the shore. One instanced mesh, wings flap in the vertex shader.
 *   - Coastal fog: soft low mist banks over the shallows and beach (a few sprites sharing the haze texture).
 * iPad budget: ~4 draw calls in all, a few hundred triangles per palm, <= 56 palms (<= 36 on the low tier), nothing
 * is allocated per frame. Everything is anchored to world grid cells, so nothing swims or pops as he walks.
 */
import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { fieldHeight } from "../field";
import { live } from "../live";
import { atmo } from "../lush/atmo";
import { dayCritterAmt } from "../../nightCritters";
import { hazeTex } from "../lush/lowHaze";
import { useDisposable } from "../useDisposable";
import { SEA_Y, coastQ, coreKeep, vnoise } from "./islandShape";

const hash2 = (a: number, b: number) => {
  const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return s - Math.floor(s);
};
const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);

// ---------------------------------------------------------------------------------------------------- palm geometry

function palmGeo(variant: number) {
  const pos: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
  const c = new THREE.Color();
  const push = (x: number, y: number, z: number, hex: string, k = 1) => {
    c.set(hex);
    pos.push(x, y, z);
    col.push(c.r * k, c.g * k, c.b * k);
    return pos.length / 3 - 1;
  };
  const H = variant === 0 ? 7.2 : 8.6;
  const lean = variant === 0 ? 1.7 : 2.6;
  const trunkAt = (t: number) => ({ x: lean * t * t, y: H * t, z: variant === 0 ? 0.25 * Math.sin(t * 3) : 0 });
  // trunk: 9 rings of 7, tapering with a flared foot, pale ring bands
  const SEG = 9;
  const SIDES = 7;
  const rings: number[][] = [];
  for (let s = 0; s <= SEG; s++) {
    const t = s / SEG;
    const p = trunkAt(t);
    const r = 0.27 - 0.12 * t + 0.16 * Math.max(0, 1 - t * 6);
    const band = s % 2 === 0 ? 1 : 0.8;
    const ring: number[] = [];
    for (let k = 0; k < SIDES; k++) {
      const a = (k / SIDES) * Math.PI * 2;
      ring.push(push(p.x + Math.cos(a) * r, p.y, p.z + Math.sin(a) * r, s % 2 === 0 ? "#9b7a52" : "#7b5c3b", band * (0.82 + 0.18 * t)));
    }
    rings.push(ring);
  }
  for (let s = 0; s < SEG; s++) {
    for (let k = 0; k < SIDES; k++) {
      const a = rings[s]![k]!, b = rings[s]![(k + 1) % SIDES]!, d = rings[s + 1]![k]!, e = rings[s + 1]![(k + 1) % SIDES]!;
      idx.push(a, b, d, b, e, d);
    }
  }
  // crown: a full skirt of long drooping fronds, plus a few shorter ones that fill the top. Still one mesh per variant.
  const top = trunkAt(1);
  const makeFrond = (az: number, len: number, elev0: number, wMul: number, droop: number) => {
    const dx = Math.cos(az), dz = Math.sin(az);
    const sx = -dz, sz = dx;
    const ROWS = 8;
    const rowsL: number[] = [];
    const rowsM: number[] = [];
    const rowsR: number[] = [];
    for (let r = 0; r <= ROWS; r++) {
      const s = r / ROWS;
      const out = len * s;
      // Rise from the crown, then hang: tips droop well below the stem.
      const y = Math.sin(elev0) * out - droop * s * s * len + 0.18;
      const horiz = Math.cos(elev0) * out * (1 - 0.1 * s * s);
      const w = (0.5 + 0.62 * Math.sin(Math.PI * Math.pow(s, 0.68))) * wMul * (r % 2 === 1 ? 0.68 : 1);
      const px = top.x + dx * horiz, pz = top.z + dz * horiz, py = top.y + y;
      const shade = 0.7 + 0.34 * s;
      // Two-tone: dark olive midrib, brighter yellow-green along the edge and toward the tip.
      const hexMid = s < 0.45 ? "#2a5c2c" : "#3d7a32";
      const hexEdge = s < 0.4 ? "#3f7e35" : "#7eb84a";
      rowsM.push(push(px, py - 0.05, pz, hexMid, shade * 0.85));
      rowsL.push(push(px + sx * w, py + w * 0.2 - 0.12 * s, pz + sz * w, hexEdge, shade));
      rowsR.push(push(px - sx * w, py + w * 0.2 - 0.12 * s, pz - sz * w, hexEdge, shade));
    }
    for (let r = 0; r < ROWS; r++) {
      idx.push(rowsM[r]!, rowsL[r]!, rowsM[r + 1]!, rowsL[r]!, rowsL[r + 1]!, rowsM[r + 1]!);
      idx.push(rowsM[r]!, rowsM[r + 1]!, rowsR[r]!, rowsR[r]!, rowsM[r + 1]!, rowsR[r + 1]!);
    }
  };
  const longN = variant === 0 ? 13 : 12;
  for (let f = 0; f < longN; f++) {
    const az = (f / longN) * Math.PI * 2 + variant * 0.31 + (hash2(f, variant) - 0.5) * 0.28;
    makeFrond(az, 3.6 + hash2(f * 3, variant) * 1.0, 0.48 + hash2(f * 7 + 1, variant) * 0.36, 0.78 + hash2(f * 11, variant + 2) * 0.55, 0.72 + hash2(f * 5, variant) * 0.28);
  }
  const shortN = variant === 0 ? 7 : 6;
  for (let f = 0; f < shortN; f++) {
    const az = (f / shortN) * Math.PI * 2 + 0.4 + variant * 0.2 + (hash2(f + 20, variant) - 0.5) * 0.4;
    makeFrond(az, 1.7 + hash2(f * 4, variant + 1) * 0.7, 0.88 + hash2(f, variant + 3) * 0.32, 0.65 + hash2(f * 9, variant) * 0.35, 0.55 + hash2(f * 2, variant) * 0.2);
  }
  // coconuts: three little dark lumps under the crown
  for (let n = 0; n < 3; n++) {
    const a = n * 2.1 + variant;
    const cx = top.x + Math.cos(a) * 0.28, cz = top.z + Math.sin(a) * 0.28, cy = top.y - 0.25;
    const ring: number[] = [];
    for (let k = 0; k < 5; k++) {
      const b = (k / 5) * Math.PI * 2;
      ring.push(push(cx + Math.cos(b) * 0.17, cy, cz + Math.sin(b) * 0.17, "#5a3d22"));
    }
    const topV = push(cx, cy + 0.17, cz, "#6c4a2a");
    const botV = push(cx, cy - 0.17, cz, "#43301c");
    for (let k = 0; k < 5; k++) idx.push(ring[k]!, ring[(k + 1) % 5]!, topV, ring[(k + 1) % 5]!, ring[k]!, botV);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// ------------------------------------------------------------------------------------------------------------ palms

const PALM_CELL = 26;
const HERO_RELAY = 30;
const dummy = new THREE.Object3D();

type Palm = { x: number; y: number; z: number; yaw: number; s: number; v: 0 | 1 };

/** Palms on a fixed jittered grid, in groves, on the dry beach band (a little above the sea, near the coast). */
function layPalms(px: number, pz: number, radius: number, cap: number): Palm[] {
  const out: Palm[] = [];
  const r2 = radius * radius;
  const i0 = Math.floor((px - radius) / PALM_CELL), i1 = Math.floor((px + radius) / PALM_CELL);
  const j0 = Math.floor((pz - radius) / PALM_CELL), j1 = Math.floor((pz + radius) / PALM_CELL);
  for (let j = j0; j <= j1; j++) {
    for (let i = i0; i <= i1; i++) {
      const x = (i + 0.15 + hash2(i, j) * 0.7) * PALM_CELL;
      const z = (j + 0.15 + hash2(j + 17, i - 5) * 0.7) * PALM_CELL;
      if ((x - px) ** 2 + (z - pz) ** 2 > r2) continue;
      // groves: palms where a slow noise is high, plus a loose scatter
      const grove = vnoise(x * 0.006 + 11, z * 0.006 - 4);
      if (grove < 0.42 && hash2(i * 3, j * 7) > 0.12) continue;
      if (hash2(i * 5 + 2, j * 11) > 0.7 + grove * 0.5) continue;
      if (coreKeep(x, z) > 0) continue;
      const h = fieldHeight(x, z);
      if (h < SEA_Y + 0.55 || h > SEA_Y + 3.3) continue;
      if (coastQ(x, z) < 0.72) continue;
      // lean toward the water: downhill
      const gx = fieldHeight(x + 3, z) - fieldHeight(x - 3, z);
      const gz = fieldHeight(x, z + 3) - fieldHeight(x, z - 3);
      if (Math.hypot(gx, gz) > 1.6) continue; // not on steep ground
      // the model leans toward +x, so yaw it round to the downhill direction
      const down = Math.hypot(gx, gz) > 0.02 ? Math.atan2(-gz, -gx) : hash2(i, j) * 6.28;
      out.push({ x, y: h - 0.25, z, yaw: -down, s: 0.85 + hash2(i + 9, j + 3) * 0.55, v: hash2(i * 13, j * 17) > 0.5 ? 1 : 0 });
      if (out.length >= cap) return out;
    }
  }
  return out;
}

function CoastPalms() {
  const lite = live.quality !== "high";
  const cap = lite ? 36 : 56;
  const radius = lite ? 240 : 320;
  const geos = useDisposable(() => [palmGeo(0), palmGeo(1)], []);
  const time = useRef({ value: 0 });
  const mat = useMemo(() => {
    const m = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uTime = time.current;
      sh.vertexShader = sh.vertexShader
        .replace("#include <common>", "#include <common>\nuniform float uTime;")
        .replace(
          "#include <begin_vertex>",
          `#include <begin_vertex>
          float hh = max(position.y - 2.0, 0.0);
          float ph = instanceMatrix[3].x * 0.13 + instanceMatrix[3].z * 0.11;
          transformed.x += sin(uTime * 1.1 + ph) * hh * 0.012 + sin(uTime * 2.4 + ph * 1.7) * max(position.y - 5.0, 0.0) * 0.012;
          transformed.z += cos(uTime * 0.9 + ph) * hh * 0.01;`,
        );
    };
    return m;
  }, []);
  useEffect(() => () => mat.dispose(), [mat]);
  const meshes = useRef<(THREE.InstancedMesh | null)[]>([null, null]);
  const last = useRef({ x: 1e9, z: 1e9 });
  useFrame(({ clock }) => {
    time.current.value = clock.elapsedTime;
    const off = live.house || live.dungeon || (live.realm && live.realm !== "surface");
    for (const m of meshes.current) if (m) m.visible = !off;
    if (off) return;
    const L = last.current;
    if (Math.hypot(live.x - L.x, live.z - L.z) < HERO_RELAY) return;
    L.x = live.x;
    L.z = live.z;
    const palms = layPalms(live.x, live.z, radius, cap);
    for (let v = 0; v < 2; v++) {
      const im = meshes.current[v];
      if (!im) continue;
      let n = 0;
      for (const p of palms) {
        if (p.v !== v) continue;
        dummy.position.set(p.x, p.y, p.z);
        dummy.rotation.set(0, p.yaw, 0);
        dummy.scale.setScalar(p.s);
        dummy.updateMatrix();
        im.setMatrixAt(n++, dummy.matrix);
      }
      im.count = n;
      im.instanceMatrix.needsUpdate = true;
    }
  });
  return (
    <>
      {[0, 1].map((v) => (
        <instancedMesh key={v} ref={(m) => { meshes.current[v] = m; }} args={[geos[v]!, mat, cap]} frustumCulled={false} castShadow={false} receiveShadow={false} count={0} userData={{ noCull: true }} />
      ))}
    </>
  );
}

// ------------------------------------------------------------------------------------------------------------ cells

/** Lattice points (jittered, world anchored) near the hero whose coastQ is in [qa, qb], nearest first. */
function shoreCells(px: number, pz: number, cell: number, radius: number, qa: number, qb: number, max: number) {
  const out: { x: number; z: number; key: string; d: number }[] = [];
  const i0 = Math.floor((px - radius) / cell), i1 = Math.floor((px + radius) / cell);
  const j0 = Math.floor((pz - radius) / cell), j1 = Math.floor((pz + radius) / cell);
  for (let j = j0; j <= j1; j++) {
    for (let i = i0; i <= i1; i++) {
      const x = (i + 0.2 + hash2(i + 3, j) * 0.6) * cell;
      const z = (j + 0.2 + hash2(j + 7, i - 2) * 0.6) * cell;
      const d = Math.hypot(x - px, z - pz);
      if (d > radius) continue;
      const q = coastQ(x, z);
      if (q < qa || q > qb) continue;
      out.push({ x, z, key: i + "," + j, d });
    }
  }
  out.sort((a, b) => a.d - b.d);
  return out.slice(0, max);
}

// ------------------------------------------------------------------------------------------------------------ birds

function gullGeo() {
  // Local +z is forward. Body is a small tapered wedge, wings are swept quads (tips grey) that flap in the shader.
  const pos: number[] = [];
  const col: number[] = [];
  const c = new THREE.Color();
  const tri = (a: number[], b: number[], d: number[], ca: string, cb: string, cd: string) => {
    for (const [p, h] of [[a, ca], [b, cb], [d, cd]] as [number[], string][]) {
      c.set(h);
      pos.push(p[0]!, p[1]!, p[2]!);
      col.push(c.r, c.g, c.b);
    }
  };
  const W = "#fbfbf6", G = "#8d939c", B = "#e9e6dc";
  // body
  tri([0, 0, 0.55], [-0.11, 0, -0.25], [0.11, 0, -0.25], W, B, B);
  tri([0, 0.09, -0.05], [-0.11, 0, -0.25], [0.11, 0, -0.25], W, B, B);
  for (const sg of [-1, 1]) {
    // inner wing then tip
    tri([0.08 * sg, 0, 0.25], [0.08 * sg, 0, -0.22], [0.8 * sg, 0, -0.18], W, B, W);
    tri([0.08 * sg, 0, 0.25], [0.8 * sg, 0, -0.18], [0.8 * sg, 0, 0.05], W, W, W);
    tri([0.8 * sg, 0, 0.05], [0.8 * sg, 0, -0.18], [1.5 * sg, 0, -0.45], W, W, G);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  return g;
}

const FLOCKS = 3;
const PER_FLOCK = 4;

function CoastBirds() {
  const lite = live.quality !== "high";
  const flocks = lite ? 2 : FLOCKS;
  const total = flocks * PER_FLOCK;
  const geo = useDisposable(() => {
    const g = gullGeo();
    const ph = new Float32Array(total);
    for (let i = 0; i < total; i++) ph[i] = hash2(i, 5) * 6.28;
    g.setAttribute("aPhase", new THREE.InstancedBufferAttribute(ph, 1));
    return g;
  }, [total]);
  const time = useRef({ value: 0 });
  const mat = useMemo(() => {
    const m = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, fog: true });
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uTime = time.current;
      sh.vertexShader = sh.vertexShader
        .replace("#include <common>", "#include <common>\nuniform float uTime;\nattribute float aPhase;")
        .replace("#include <begin_vertex>", `#include <begin_vertex>
          float fl = sin(uTime * 6.5 + aPhase) * 0.5 + 0.1;
          transformed.y += abs(position.x) * fl * 0.55 - pow(abs(position.x), 2.0) * 0.12 * (0.6 + fl);`);
    };
    return m;
  }, []);
  useEffect(() => () => mat.dispose(), [mat]);
  const mesh = useRef<THREE.InstancedMesh>(null);
  const slots = useRef(Array.from({ length: flocks }, () => ({ key: "", x: 0, z: 0, vis: 0, alt: 28, dir: 1 })));
  const tick = useRef(0);
  const tint = useRef(new THREE.Color());
  useFrame(({ clock, scene }, dt) => {
    const im = mesh.current;
    if (!im) return;
    const t = clock.elapsedTime;
    time.current.value = t;
    // NUM-121 (Kal): the shore gulls fly off to roost at dusk and stay away at night.
    const dayBirds = dayCritterAmt(live.dusk);
    const off = live.house || live.dungeon || (live.realm && live.realm !== "surface") || dayBirds <= 0.01;
    im.visible = !off;
    if (off) return;
    // choose flock centres: shore cells near him, kept while they stay in range, refreshed once a second
    tick.current -= dt;
    const S = slots.current;
    if (tick.current <= 0) {
      tick.current = 1;
      const cells = shoreCells(live.x, live.z, 150, 520, 0.97, 1.1, 8);
      for (const s of S) if (s.key && !cells.some((c) => c.key === s.key)) s.key = "";
      for (const c of cells) {
        if (S.some((s) => s.key === c.key)) continue;
        const free = S.find((s) => !s.key && s.vis < 0.02);
        if (!free) break;
        free.key = c.key;
        free.x = c.x;
        free.z = c.z;
        free.alt = 14 + hash2(c.x, c.z) * 14;
        free.dir = hash2(c.z, c.x) > 0.5 ? 1 : -1;
      }
    }
    // gulls pick up the evening colour a little
    const fog = scene.fog as THREE.Fog | null;
    tint.current.set("#ffffff");
    if (fog) tint.current.lerp(fog.color, 0.22);
    tint.current.lerp(atmo.sunColor, 0.3 * atmo.glow);
    tint.current.multiplyScalar(1 - 0.55 * Math.max(0, Math.min(1, (atmo.dusk - 0.55) / 0.35)));
    mat.color.copy(tint.current);
    let n = 0;
    S.forEach((s, f) => {
      s.vis += ((s.key ? 1 : 0) - s.vis) * (1 - Math.exp(-dt * 1.5));
      for (let b = 0; b < PER_FLOCK; b++) {
        const k = f * PER_FLOCK + b;
        const sp = 0.16 + hash2(k, 2) * 0.06;
        const th = t * sp * s.dir + k * 1.9;
        const R = 38 + hash2(k, 9) * 46;
        const x = s.x + Math.cos(th) * R;
        const z = s.z + Math.sin(th) * R * 0.8;
        const y = SEA_Y + s.alt + Math.sin(t * 0.35 + k) * 3 + b * 2.5 + (1 - dayBirds) * 9;
        const fx = -Math.sin(th) * s.dir, fz = Math.cos(th) * 0.8 * s.dir;
        dummy.position.set(x, y, z);
        dummy.rotation.set(0, Math.atan2(fx, fz), -0.28 * s.dir);
        dummy.scale.setScalar(2.7 * s.vis * (0.4 + 0.6 * dayBirds));
        dummy.updateMatrix();
        im.setMatrixAt(n++, dummy.matrix);
      }
    });
    im.count = n;
    im.instanceMatrix.needsUpdate = true;
  });
  return <instancedMesh ref={mesh} args={[geo, mat, total]} frustumCulled={false} count={0} userData={{ noCull: true }} renderOrder={4} />;
}

// ------------------------------------------------------------------------------------------------------------- fog

const WHITE = new THREE.Color("#ffffff");
const GOLD = new THREE.Color("#f0b45a");

function CoastFog() {
  const lite = live.quality !== "high";
  const N = lite ? 8 : 12;
  const mats = useMemo(
    () => Array.from({ length: N }, () => new THREE.SpriteMaterial({ map: hazeTex(), transparent: true, depthWrite: false, depthTest: true, opacity: 0, fog: false, color: "#ffffff" })),
    [N],
  );
  useEffect(() => () => mats.forEach((m) => m.dispose()), [mats]);
  const group = useRef<THREE.Group>(null);
  const slots = useRef(Array.from({ length: N }, () => ({ key: "", x: 0, z: 0, w: 130, h: 18, vis: 0, seed: 0 })));
  const tick = useRef(0);
  const col = useRef(new THREE.Color());
  useFrame(({ scene, camera, clock }, dt) => {
    const g = group.current;
    if (!g) return;
    const off = live.house || live.dungeon || (live.realm && live.realm !== "surface");
    g.visible = !off;
    if (off) return;
    const S = slots.current;
    tick.current -= dt;
    if (tick.current <= 0) {
      tick.current = 1;
      const cells = shoreCells(live.x, live.z, 95, 430, 0.99, 1.16, N + 4);
      for (const s of S) if (s.key && !cells.some((c) => c.key === s.key)) s.key = "";
      for (const c of cells) {
        if (S.some((s) => s.key === c.key)) continue;
        const free = S.find((s) => !s.key && s.vis < 0.02);
        if (!free) break;
        free.key = c.key;
        free.x = c.x;
        free.z = c.z;
        free.seed = hash2(c.x, c.z) * 10;
        free.w = 150 + hash2(c.z, c.x) * 90;
        free.h = 26 + hash2(c.x + 1, c.z) * 14;
      }
    }
    const fog = scene.fog as THREE.Fog | null;
    if (fog) col.current.copy(fog.color);
    col.current.lerp(WHITE, 0.75 * (1 - atmo.dusk)).lerp(GOLD, 0.3 * atmo.glow).lerp(atmo.sunColor, 0.2 * atmo.glow);
    const night = clamp01((atmo.dusk - 0.55) / 0.35);
    // a faint sea mist by day, thicker in the golden hours, thin at night
    const dense = 0.46 + 0.36 * atmo.glow - 0.24 * night;
    const t = clock.elapsedTime;
    g.children.forEach((c, i) => {
      const s = S[i]!;
      s.vis += ((s.key ? 1 : 0) - s.vis) * (1 - Math.exp(-dt * 1.2));
      const sp = c as THREE.Sprite;
      const d = Math.hypot(camera.position.x - s.x, camera.position.z - s.z);
      const near = clamp01((d - 30) / 55);
      const m = mats[i]!;
      m.color.copy(col.current);
      m.opacity = dense * s.vis * near * (0.85 + 0.15 * Math.sin(t * 0.08 + s.seed));
      sp.position.set(s.x + Math.sin(t * 0.03 + s.seed) * 5, SEA_Y + s.h * 0.17 + 0.5, s.z);
      sp.scale.set(s.w, s.h, 1);
      sp.visible = m.opacity > 0.004;
    });
  });
  return (
    <group ref={group}>
      {mats.map((m, i) => (
        <sprite key={i} material={m} renderOrder={5} />
      ))}
    </group>
  );
}

export function CoastArt() {
  return (
    <>
      <CoastPalms />
      <CoastBirds />
      <CoastFog />
    </>
  );
}
