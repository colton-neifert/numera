/**
 * Run 214 DARK_WOODS (Payton): mysterious, magical woods on the south-west Field,
 * just north of the pond. Tall dark pines, mixed-color mushrooms that brighten when
 * you walk near, orange/red fall leaves, soft fog, woods animals, Mossbeard's
 * mushroom house, and a first look at Pip's tree and the sunken library ruins.
 * iPad-safe: instanced meshes, emissive glow (almost no real lights), few animals.
 * Far Tower is not touched.
 */
import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { heightAt, pathU, VX, VZ, treeSolids, POND } from "./field";
import { waterU } from "./lush/waterRuns";
import { live } from "./live";
import { lamb } from "./mats";
import { Instanced, seeded, type Inst } from "./hushWood";
import { payOnce, secretFound } from "./discovery";
import { useGame } from "../store";
import { stepWoodsAudio } from "./darkWoodsAudio";
import {
  WOODS_AT, WOODS_R, inRing, inWoods, HOUSE_AT, MOSSBEARD_AT, CAVE_AT, FISH_AT,
  TREE_AT, RUINS_AT, JAR_AT, POTIONS_AT, POTION_COST, POTION_MS, FIREFLY_QUEST,
  HEART_ID, MAP_ID, FOX_HOMES, SQUIRREL_HOMES, OWL_PERCHES,
} from "./darkWoodsData";

function tint(g: THREE.BufferGeometry, hex: string) {
  const c = new THREE.Color(hex);
  const ni = g.index ? g.toNonIndexed() : g;
  const n = ni.getAttribute("position").count;
  const col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const m = 0.88 + ((i * 17) % 9) * 0.02;
    col[i * 3] = c.r * m;
    col[i * 3 + 1] = c.g * m;
    col[i * 3 + 2] = c.b * m;
  }
  ni.setAttribute("color", new THREE.BufferAttribute(col, 3));
  return ni;
}

function darkPineGeo(seed: number) {
  const rnd = seeded(800 + seed);
  const parts: THREE.BufferGeometry[] = [];
  const h = 7.2 + rnd() * 2.4;
  const trunk = new THREE.CylinderGeometry(0.16 + rnd() * 0.06, 0.28 + rnd() * 0.08, h * 0.55, 7);
  trunk.translate(0, h * 0.275, 0);
  parts.push(tint(trunk, "#6a4a2c"));
  const tiers = 5;
  for (let i = 0; i < tiers; i++) {
    const u = i / (tiers - 1);
    const r = (2.15 - u * 1.55) * (0.92 + rnd() * 0.16);
    const th = 2.4 - u * 0.45;
    const y = h * 0.28 + u * h * 0.62;
    const cone = new THREE.ConeGeometry(r, th, 8, 1, true);
    cone.translate(0, y, 0);
    const green = u > 0.7 ? "#4a7a52" : u > 0.35 ? "#3a6244" : "#2e5238";
    parts.push(tint(cone, green));
  }
  const g = mergeGeometries(parts)!;
  parts.forEach((p) => p.dispose());
  g.computeVertexNormals();
  return g;
}

function canPlantWood(x: number, z: number) {
  if (!inWoods(x, z, -1.5) || !inRing(x, z, 196)) return false;
  if (Math.hypot(x - VX, z - VZ) < 56) return false;
  if (pathU(x, z) > 0.16) return false;
  if (waterU(x, z, 3) > 0) return false;
  if (Math.hypot(x - POND.x, z - POND.z) < POND.r + 3) return false;
  if (Math.hypot(x - HOUSE_AT.x, z - HOUSE_AT.z) < 10) return false;
  if (Math.hypot(x - CAVE_AT.x, z - CAVE_AT.z) < 5.2) return false;
  if (Math.hypot(x - TREE_AT.x, z - TREE_AT.z) < 5.5) return false;
  if (Math.hypot(x - RUINS_AT.x, z - RUINS_AT.z) < 6) return false;
  if (Math.hypot(x - MOSSBEARD_AT.x, z - MOSSBEARD_AT.z) < 4) return false;
  return true;
}

function WoodsPines() {
  const geos = useMemo(() => [darkPineGeo(1), darkPineGeo(2), darkPineGeo(3)], []);
  const lists = useMemo(() => {
    const rnd = seeded(214);
    const bins: Inst[][] = [[], [], []];
    const spots: { x: number; z: number; r: number }[] = [];
    const tryPlace = (x: number, z: number) => {
      if (!canPlantWood(x, z)) return;
      if (spots.some((s) => Math.hypot(s.x - x, s.z - z) < 4.2)) return;
      const y = heightAt(x, z);
      const s = 0.95 + rnd() * 0.55;
      const kind = Math.floor(rnd() * 3);
      bins[kind]!.push({ x, y, z, sx: s, sy: s * (0.95 + rnd() * 0.2), sz: s, ry: rnd() * 6, c: "#1e3826" });
      spots.push({ x, z, r: 1.1 * s });
    };
    for (let i = 0; i < 70; i++) {
      const a = rnd() * Math.PI * 2;
      const r = Math.sqrt(rnd()) * (WOODS_R - 2);
      tryPlace(WOODS_AT.x + Math.cos(a) * r, WOODS_AT.z + Math.sin(a) * r);
    }
    return { bins, spots };
  }, []);
  useEffect(() => {
    treeSolids.set("darkWoods", lists.spots);
    return () => {
      treeSolids.delete("darkWoods");
      geos.forEach((g) => g.dispose());
    };
  }, [geos, lists.spots]);
  return (
    <group name="darkPines">
      {geos.map((geo, i) => lists.bins[i]!.length ? (
        <PineInstances key={i} geo={geo} list={lists.bins[i]!} />
      ) : null)}
    </group>
  );
}

function PineInstances({ geo, list }: { geo: THREE.BufferGeometry; list: Inst[] }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  useEffect(() => {
    const m = ref.current;
    if (!m) return;
    const o = new THREE.Object3D();
    list.forEach((p, i) => {
      o.position.set(p.x, p.y, p.z);
      o.rotation.set(0, p.ry, 0);
      o.scale.set(p.sx, p.sy, p.sz);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
    });
    m.instanceMatrix.needsUpdate = true;
    m.computeBoundingSphere();
  }, [list]);
  return (
    <instancedMesh ref={ref} args={[geo, undefined, list.length]} castShadow receiveShadow>
      <meshLambertMaterial vertexColors />
    </instancedMesh>
  );
}

const LEAF_COLS = ["#d06028", "#c43a22", "#e09030", "#a83818", "#e8a040"];

function FallCarpet() {
  const leaf = useMemo(() => {
    const g = new THREE.CylinderGeometry(0.18, 0.2, 0.02, 7);
    g.rotateX(Math.PI / 2);
    return g;
  }, []);
  const list = useMemo(() => {
    const rnd = seeded(215);
    const out: Inst[] = [];
    for (let i = 0; i < 220; i++) {
      const a = rnd() * Math.PI * 2;
      const r = Math.sqrt(rnd()) * (WOODS_R - 1);
      const x = WOODS_AT.x + Math.cos(a) * r;
      const z = WOODS_AT.z + Math.sin(a) * r;
      if (!inWoods(x, z, -0.5) || waterU(x, z, 2) > 0) continue;
      if (Math.hypot(x - HOUSE_AT.x, z - HOUSE_AT.z) < 3.5) continue;
      const y = heightAt(x, z) + 0.02;
      const s = 0.7 + rnd() * 1.1;
      out.push({ x, y, z, sx: s, sy: s, sz: s * 0.7, ry: rnd() * 6, c: LEAF_COLS[Math.floor(rnd() * LEAF_COLS.length)] });
    }
    return out;
  }, []);
  useEffect(() => () => leaf.dispose(), [leaf]);
  return <Instanced geo={leaf} list={list} color="#d06028" />;
}

function FallingLeaves() {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const n = 22;
  const seeds = useMemo(() => Array.from({ length: n }, (_, i) => ({
    a: i * 1.7, r: 6 + (i % 7) * 3.2, y: 3 + (i % 5) * 1.4, s: 0.35 + (i % 3) * 0.1, w: 0.3 + (i % 4) * 0.08,
  })), []);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  useFrame(({ clock }) => {
    const m = mesh.current;
    if (!m) return;
    const t = clock.elapsedTime;
    if (Math.hypot(live.x - WOODS_AT.x, live.z - WOODS_AT.z) > WOODS_R + 40) {
      m.visible = false;
      return;
    }
    m.visible = true;
    for (let i = 0; i < n; i++) {
      const s = seeds[i]!;
      const x = WOODS_AT.x + Math.cos(t * s.w + s.a) * s.r;
      const z = WOODS_AT.z + Math.sin(t * s.w * 0.8 + s.a) * s.r;
      const y = heightAt(x, z) + ((s.y + t * 0.55) % 7.5);
      dummy.position.set(x, y, z);
      dummy.rotation.set(t * 0.7 + i, t * 0.4, 0.4);
      dummy.scale.setScalar(s.s);
      dummy.updateMatrix();
      m.setMatrixAt(i, dummy.matrix);
    }
    m.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, n]} castShadow={false}>
      <cylinderGeometry args={[0.16, 0.18, 0.02, 6]} />
      <meshLambertMaterial color="#d06028" />
    </instancedMesh>
  );
}

const SHROOM_COLS = ["#7a4ad0", "#3aa0e0", "#e07040", "#50c878", "#d0a030", "#e060a0"];

function GlowMushrooms() {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const spots = useMemo(() => {
    const rnd = seeded(216);
    const out: { x: number; z: number; y: number; s: number; c: THREE.Color }[] = [];
    const plant = (x: number, z: number, s: number, col: string) => {
      if (waterU(x, z, 2) > 0 || !inRing(x, z, 196)) return;
      out.push({ x, z, y: heightAt(x, z), s, c: new THREE.Color(col) });
    };
    const cluster: [number, number][] = [[-108, -150], [-110, -149], [-106, -151], [-109, -147], [-111, -152], [-104, -148], [-107, -153]];
    cluster.forEach(([x, z], i) => plant(x, z, 1.5 + (i % 3) * 0.25, SHROOM_COLS[i % SHROOM_COLS.length]!));
    for (let i = 0; i < 48; i++) {
      const a = rnd() * Math.PI * 2;
      const r = 4 + Math.sqrt(rnd()) * (WOODS_R - 6);
      const x = WOODS_AT.x + Math.cos(a) * r;
      const z = WOODS_AT.z + Math.sin(a) * r;
      if (!inWoods(x, z, -3) || waterU(x, z, 2) > 0) continue;
      if (Math.hypot(x - HOUSE_AT.x, z - HOUSE_AT.z) < 4) continue;
      plant(x, z, 1.15 + rnd() * 1.1, SHROOM_COLS[Math.floor(rnd() * SHROOM_COLS.length)]!);
    }
    return out;
  }, []);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const cap = useMemo(() => {
    const g = new THREE.SphereGeometry(0.32, 8, 6, 0, Math.PI * 2, 0, Math.PI / 2);
    g.scale(1, 0.62, 1);
    g.translate(0, 0.42, 0);
    const stem = new THREE.CylinderGeometry(0.08, 0.11, 0.42, 6);
    stem.translate(0, 0.21, 0);
    const m = mergeGeometries([g, stem])!;
    g.dispose();
    stem.dispose();
    return m;
  }, []);
  const colors = useMemo(() => new Float32Array(spots.length * 3), [spots.length]);
  useEffect(() => {
    const m = mesh.current;
    if (!m) return;
    for (let i = 0; i < spots.length; i++) {
      const s = spots[i]!;
      dummy.position.set(s.x, s.y, s.z);
      dummy.scale.setScalar(s.s);
      dummy.rotation.set(0, i * 0.7, 0);
      dummy.updateMatrix();
      m.setMatrixAt(i, dummy.matrix);
    }
    m.instanceMatrix.needsUpdate = true;
    if (!m.instanceColor) m.instanceColor = new THREE.InstancedBufferAttribute(colors, 3);
  }, [spots, colors, cap, dummy]);
  useFrame(() => {
    const m = mesh.current;
    if (!m || !m.instanceColor) return;
    const tmp = new THREE.Color();
    for (let i = 0; i < spots.length; i++) {
      const s = spots[i]!;
      const d = Math.hypot(live.x - s.x, live.z - s.z);
      const glow = THREE.MathUtils.clamp(1 - d / 7.5, 0, 1);
      tmp.copy(s.c);
      tmp.lerp(new THREE.Color("#fff4c8"), glow * 0.55);
      tmp.multiplyScalar(0.55 + glow * 1.15);
      m.instanceColor.setXYZ(i, tmp.r, tmp.g, tmp.b);
    }
    m.instanceColor.needsUpdate = true;
  });
  useEffect(() => () => cap.dispose(), [cap]);
  return (
    <instancedMesh ref={mesh} args={[cap, undefined, spots.length]}>
      <meshBasicMaterial toneMapped={false} />
    </instancedMesh>
  );
}

function WoodsFog() {
  const cards = useMemo(() => {
    const rnd = seeded(217);
    const out: { x: number; z: number; y: number; s: number; ry: number }[] = [];
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + rnd() * 0.3;
      const r = 8 + rnd() * 18;
      const x = WOODS_AT.x + Math.cos(a) * r;
      const z = WOODS_AT.z + Math.sin(a) * r;
      if (!inRing(x, z, 196)) continue;
      out.push({ x, z, y: heightAt(x, z) + 1.1, s: 7 + rnd() * 5, ry: a + Math.PI / 2 });
    }
    return out;
  }, []);
  return (
    <group name="woodsFog">
      {cards.map((c, i) => (
        <mesh key={i} position={[c.x, c.y, c.z]} scale={[c.s * 0.55, 0.7, c.s * 0.35]} rotation={[0, c.ry, 0]}>
          <icosahedronGeometry args={[1.1, 1]} />
          <meshBasicMaterial color="#c8d0d8" transparent opacity={0.16} depthWrite={false} />
        </mesh>
      ))}
    </group>
  );
}

function AnimalBody({ color, scale = 1 }: { color: string; scale?: number }) {
  return (
    <group scale={scale}>
      <mesh position={[0, 0.28, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.18, 0.2, 0.48, 8]} />
        {lamb(color)}
      </mesh>
      <mesh position={[0.28, 0.3, 0]}>
        <icosahedronGeometry args={[0.16, 1]} />
        {lamb(color)}
      </mesh>
      <mesh position={[-0.3, 0.3, 0]}>
        <icosahedronGeometry args={[0.14, 1]} />
        {lamb(color)}
      </mesh>
    </group>
  );
}

function Fox({ home }: { home: (typeof FOX_HOMES)[number] }) {
  const ref = useRef<THREE.Group>(null);
  const st = useRef({ x: home.x, z: home.z, yaw: 0, hide: 0 });
  useFrame((_, dt) => {
    const g = ref.current;
    if (!g) return;
    const s = st.current;
    const d = Math.hypot(live.x - s.x, live.z - s.z);
    if (d < 9) s.hide = Math.min(1, s.hide + dt * 1.6);
    else s.hide = Math.max(0, s.hide - dt * 0.45);
    const tx = home.x + (home.hideX - home.x) * s.hide;
    const tz = home.z + (home.hideZ - home.z) * s.hide;
    s.x += (tx - s.x) * Math.min(1, dt * 4);
    s.z += (tz - s.z) * Math.min(1, dt * 4);
    s.yaw = Math.atan2(tx - s.x + 0.001, tz - s.z);
    g.position.set(s.x, heightAt(s.x, s.z), s.z);
    g.rotation.y = s.yaw;
    g.scale.setScalar(1 - s.hide * 0.15);
  });
  return (
    <group ref={ref} position={[home.x, heightAt(home.x, home.z), home.z]}>
      <AnimalBody color="#e07030" />
      <mesh position={[-0.48, 0.28, 0]} rotation={[0, 0, 0.5]} scale={[0.7, 0.35, 0.28]}>
        <icosahedronGeometry args={[0.2, 0]} />
        {lamb("#d06028")}
      </mesh>
      <mesh position={[0.22, 0.22, 0]} scale={[0.5, 0.35, 0.45]}>
        <icosahedronGeometry args={[0.12, 0]} />
        {lamb("#f4ead8")}
      </mesh>
      {[-0.07, 0.07].map((z) => (
        <mesh key={z} position={[0.32, 0.46, z]} rotation={[0.2, 0, 0.5]}>
          <coneGeometry args={[0.05, 0.12, 5]} />
          {lamb("#e07030")}
        </mesh>
      ))}
    </group>
  );
}

function Squirrel({ home }: { home: { x: number; z: number } }) {
  const ref = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    const g = ref.current;
    if (!g) return;
    const t = clock.elapsedTime;
    const hop = Math.abs(Math.sin(t * 2.2 + home.x));
    const a = t * 0.4 + home.x;
    const x = home.x + Math.cos(a) * 1.6;
    const z = home.z + Math.sin(a) * 1.6;
    g.position.set(x, heightAt(x, z) + hop * 0.18, z);
    g.rotation.y = a + Math.PI / 2;
  });
  return (
    <group ref={ref}>
      <AnimalBody color="#8a5a32" scale={0.45} />
      <mesh position={[-0.22, 0.22, 0]} rotation={[0, 0, 0.8]} scale={[0.8, 0.35, 0.25]}>
        <icosahedronGeometry args={[0.12, 0]} />
        {lamb("#7a4a28")}
      </mesh>
    </group>
  );
}

function PerchedOwl({ p }: { p: { x: number; z: number; y: number } }) {
  return (
    <group position={[p.x, heightAt(p.x, p.z) + p.y, p.z]}>
      <mesh>
        <icosahedronGeometry args={[0.16, 1]} />
        {lamb("#6a5a40")}
      </mesh>
      <mesh position={[0, 0.02, 0.12]}>
        <icosahedronGeometry args={[0.07, 0]} />
        {lamb("#efe6d0")}
      </mesh>
      <mesh position={[0, 0.02, 0.16]} scale={[0.5, 0.5, 0.3]}>
        <icosahedronGeometry args={[0.04, 0]} />
        {lamb("#2a2018")}
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * 0.14, 0.02, 0]} rotation={[0.2, 0, s * 0.5]} scale={[0.7, 0.22, 0.5]}>
          <icosahedronGeometry args={[0.14, 0]} />
          {lamb("#5a4a32")}
        </mesh>
      ))}
    </group>
  );
}

function SleepyOwl() {
  const ref = useRef<THREE.Group>(null);
  const y0 = heightAt(HOUSE_AT.x + 1.6, HOUSE_AT.z + 0.4) + 3.15;
  useFrame(({ clock }) => {
    const g = ref.current;
    if (!g) return;
    g.position.y = y0 + Math.sin(clock.elapsedTime * 0.7) * 0.03;
  });
  return (
    <group ref={ref} position={[HOUSE_AT.x + 1.6, y0, HOUSE_AT.z + 0.4]} rotation={[0, -0.8, 0]}>
      <mesh>
        <icosahedronGeometry args={[0.2, 1]} />
        {lamb("#6a5a40")}
      </mesh>
      {[-0.06, 0.06].map((x) => (
        <mesh key={x} position={[x, 0.06, 0.14]} scale={[1, 0.35, 1]}>
          <icosahedronGeometry args={[0.055, 0]} />
          {lamb("#2a2018")}
        </mesh>
      ))}
      <mesh position={[0, -0.02, 0.18]} rotation={[Math.PI / 2, 0, 0]}>
        <coneGeometry args={[0.03, 0.08, 5]} />
        {lamb("#e09030")}
      </mesh>
    </group>
  );
}

function BearMesh({ pose }: { pose: "sleep" | "fish" }) {
  return (
    <group rotation={pose === "sleep" ? [0, 0, 0.7] : [0, 0, 0]}>
      <mesh position={[0, 0.42, 0]} rotation={[0, 0, Math.PI / 2]} scale={[1.15, 1.3, 1.15]}>
        <cylinderGeometry args={[0.32, 0.36, 0.85, 8]} />
        {lamb("#6a4a32")}
      </mesh>
      <mesh position={[0.5, 0.48, 0]}>
        <icosahedronGeometry args={[0.28, 1]} />
        {lamb("#6a4a32")}
      </mesh>
      <mesh position={[0.68, 0.42, 0]} scale={[0.7, 0.55, 0.6]}>
        <icosahedronGeometry args={[0.16, 0]} />
        {lamb("#5a3a28")}
      </mesh>
      {[-0.16, 0.16].map((z) => (
        <mesh key={z} position={[0.42, 0.7, z]}>
          <icosahedronGeometry args={[0.08, 0]} />
          {lamb("#5a3a28")}
        </mesh>
      ))}
      {pose === "fish" ? (
        <mesh position={[0.55, 0.7, 0.35]} rotation={[0.2, 0, 0.6]}>
          <cylinderGeometry args={[0.08, 0.1, 0.55, 6]} />
          {lamb("#6a4a32")}
        </mesh>
      ) : (
        <mesh position={[0.15, 0.22, 0.15]} scale={[0.8, 0.4, 0.6]}>
          <icosahedronGeometry args={[0.2, 0]} />
          {lamb("#6a4a32")}
        </mesh>
      )}
    </group>
  );
}

function SleepingBear() {
  const y = heightAt(CAVE_AT.x + 0.8, CAVE_AT.z + 1.4);
  const ref = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    const g = ref.current;
    if (!g) return;
    const b = 0.98 + Math.sin(clock.elapsedTime * 1.1) * 0.03;
    g.scale.set(1, b, 1);
  });
  return (
    <group ref={ref} position={[CAVE_AT.x + 0.8, y, CAVE_AT.z + 1.4]} rotation={[0, 0.6, 0]}>
      <BearMesh pose="sleep" />
    </group>
  );
}

function FishingBear() {
  const y = heightAt(FISH_AT.x, FISH_AT.z);
  const paw = useRef<THREE.Group>(null);
  const fish = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (paw.current) paw.current.rotation.z = Math.sin(t * 1.6) * 0.55 - 0.2;
    if (fish.current) {
      const up = Math.max(0, Math.sin(t * 1.6 - 0.4));
      fish.current.position.set(0.7, 0.15 + up * 0.7, 0.25);
      fish.current.rotation.z = -0.4 - up;
      fish.current.visible = up > 0.1;
    }
  });
  return (
    <group position={[FISH_AT.x, y - 0.05, FISH_AT.z]} rotation={[0, -0.4, 0]}>
      <BearMesh pose="fish" />
      <group ref={paw} position={[0.35, 0.55, 0.2]} />
      <mesh ref={fish} position={[0.7, 0.2, 0.25]} rotation={[0, 0.4, -0.5]}>
        <icosahedronGeometry args={[0.08, 0]} />
        {lamb("#7aa0b8")}
      </mesh>
    </group>
  );
}

function BearCave() {
  const y = heightAt(CAVE_AT.x, CAVE_AT.z);
  const rocks = useMemo(() => {
    const rnd = seeded(218);
    return Array.from({ length: 8 }, (_, i) => {
      const a = -0.6 + (i / 7) * 2.6;
      return {
        x: Math.cos(a) * 2.1, z: Math.sin(a) * 1.6, s: 0.7 + rnd() * 0.7,
        y: 0.4 + rnd() * 0.5, rx: rnd(), ry: rnd() * 6,
      };
    });
  }, []);
  useEffect(() => {
    treeSolids.set("woodsCave", [{ x: CAVE_AT.x, z: CAVE_AT.z, r: 2.4 }]);
    return () => { treeSolids.delete("woodsCave"); };
  }, []);
  return (
    <group position={[CAVE_AT.x, y, CAVE_AT.z]} rotation={[0, 0.5, 0]}>
      {rocks.map((r, i) => (
        <mesh key={i} position={[r.x, r.y, r.z]} scale={r.s} rotation={[r.rx, r.ry, 0]}>
          <icosahedronGeometry args={[0.7, 0]} />
          {lamb(i % 2 ? "#5a584e" : "#4a4a42", { kind: "stone" })}
        </mesh>
      ))}
      <mesh position={[0, 0.85, -0.2]} scale={[1.5, 1.15, 1.1]}>
        <icosahedronGeometry args={[1.05, 1]} />
        {lamb("#3a3834", { kind: "stone" })}
      </mesh>
      <mesh position={[0, 0.55, 0.55]} rotation={[0, 0, 0]}>
        <cylinderGeometry args={[0.85, 0.95, 1.3, 10, 1, true]} />
        <meshLambertMaterial color="#1a1816" side={THREE.BackSide} />
      </mesh>
    </group>
  );
}

function WoodsBrook() {
  const pts = useMemo(() => {
    const raw: [number, number][] = [
      [-112, -150], [-108, -156], [-106, -161], [FISH_AT.x, FISH_AT.z],
    ];
    return raw.filter(([x, z]) => inRing(x, z, 197)).map(([x, z]) => ({ x, z, y: heightAt(x, z) - 0.06 }));
  }, []);
  return (
    <group name="woodsBrook">
      {pts.map((p, i) => {
        const n = pts[i + 1];
        if (!n) return (
          <mesh key={i} position={[p.x, p.y, p.z]} rotation={[-Math.PI / 2, 0, 0]}>
            <circleGeometry args={[0.85, 10]} />
            <meshLambertMaterial color="#3a6a88" transparent opacity={0.72} />
          </mesh>
        );
        const dx = n.x - p.x, dz = n.z - p.z;
        const len = Math.hypot(dx, dz);
        const mid = { x: (p.x + n.x) / 2, z: (p.z + n.z) / 2, y: (p.y + n.y) / 2 };
        return (
          <mesh key={i} position={[mid.x, mid.y, mid.z]} rotation={[-Math.PI / 2, 0, Math.atan2(dx, dz)]}>
            <planeGeometry args={[1.5, len + 0.4]} />
            <meshLambertMaterial color="#3a6a88" transparent opacity={0.72} />
          </mesh>
        );
      })}
    </group>
  );
}

function MushroomHouse() {
  const y = heightAt(HOUSE_AT.x, HOUSE_AT.z);
  useEffect(() => {
    treeSolids.set("mossHouse", [{ x: HOUSE_AT.x, z: HOUSE_AT.z, r: 3.6 }]);
    return () => { treeSolids.delete("mossHouse"); };
  }, []);
  return (
    <group position={[HOUSE_AT.x, y, HOUSE_AT.z]} rotation={[0, 0.7, 0]}>
      <mesh position={[0, 1.35, 0]}>
        <cylinderGeometry args={[1.45, 1.7, 2.7, 12]} />
        {lamb("#efe6d4")}
      </mesh>
      <mesh position={[0, 3.35, 0]} scale={[1, 0.72, 1]}>
        <icosahedronGeometry args={[2.55, 1]} />
        <meshStandardMaterial color="#c44a6a" emissive="#6a2038" emissiveIntensity={0.35} roughness={0.7} />
      </mesh>
      {[[-1.1, 0.8], [1.2, 0.4], [0.2, -1.3], [-0.6, -0.9], [0.9, -0.7]].map(([x, z], i) => (
        <mesh key={i} position={[x, 3.55, z]} scale={0.22 + (i % 3) * 0.06}>
          <icosahedronGeometry args={[0.55, 1]} />
          {lamb("#efe6d4")}
        </mesh>
      ))}
      <mesh position={[0, 1.15, 1.55]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.55, 0.58, 0.2, 12]} />
        {lamb("#4a3020", { kind: "wood" })}
      </mesh>
      <mesh position={[0, 1.15, 1.62]} rotation={[Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.48, 12]} />
        <meshBasicMaterial color="#2a1c12" />
      </mesh>
      {[[-0.85, 1.7, 1.2], [0.85, 1.7, 1.2]].map(([x, yy, z], i) => (
        <mesh key={i} position={[x, yy, z]} rotation={[0, i ? -0.3 : 0.3, 0]}>
          <circleGeometry args={[0.22, 10]} />
          <meshBasicMaterial color="#f0c878" toneMapped={false} />
        </mesh>
      ))}
    </group>
  );
}

function PotionBottle({ color, x, z, kind }: { color: string; x: number; z: number; kind: "red" | "blue" | "green" }) {
  const y = heightAt(x, z);
  const cool = useRef(0);
  useFrame((_, dt) => {
    cool.current = Math.max(0, cool.current - dt);
    if (live.house || cool.current > 0) return;
    if (Math.hypot(live.x - x, live.z - z) > 1.55) return;
    const label = kind === "red" ? "Red potion, 20 rupees — mends hearts" : kind === "blue" ? "Blue potion, 25 rupees — swift feet for a while" : "Green potion, 25 rupees — high jumps for a while";
    live.hint = label;
    if ((live.speed ?? 0) > 2.2) return;
    const g = useGame.getState();
    const cost = POTION_COST[kind];
    if (kind === "red") {
      if (g.coins < cost) { live.banner = "You need more rupees."; live.bannerMs = 1400; cool.current = 1.4; return; }
      const ok = g.buyHearts();
      live.banner = ok ? "The red potion warms you. Your hearts feel better." : "Your hearts are already full.";
      live.bannerMs = 1600;
      cool.current = 1.6;
      return;
    }
    if (g.coins < cost) { live.banner = "You need more rupees."; live.bannerMs = 1400; cool.current = 1.4; return; }
    useGame.setState({ coins: g.coins - cost });
    const until = performance.now() + POTION_MS;
    if (kind === "blue") {
      live.potionFastUntil = until;
      live.banner = "The blue potion makes your feet feel light and quick!";
    } else {
      live.potionJumpUntil = until;
      live.banner = "The green potion makes you feel springy!";
    }
    live.bannerMs = 1700;
    cool.current = 1.6;
  });
  return (
    <group position={[x, y + 0.62, z]}>
      <mesh>
        <icosahedronGeometry args={[0.13, 1]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.25} roughness={0.35} />
      </mesh>
      <mesh position={[0, 0.14, 0]}>
        <cylinderGeometry args={[0.04, 0.05, 0.1, 6]} />
        {lamb("#efe6d4")}
      </mesh>
    </group>
  );
}

function PotionStump() {
  const y = heightAt(POTIONS_AT.x, POTIONS_AT.z);
  return (
    <group>
      <mesh position={[POTIONS_AT.x, y + 0.28, POTIONS_AT.z]}>
        <cylinderGeometry args={[0.42, 0.48, 0.56, 9]} />
        {lamb("#6a4a2c", { kind: "wood" })}
      </mesh>
      <PotionBottle color="#c42a22" x={POTIONS_AT.x - 0.2} z={POTIONS_AT.z} kind="red" />
      <PotionBottle color="#2a6ad0" x={POTIONS_AT.x + 0.05} z={POTIONS_AT.z + 0.18} kind="blue" />
      <PotionBottle color="#2a8a3a" x={POTIONS_AT.x + 0.18} z={POTIONS_AT.z - 0.14} kind="green" />
    </group>
  );
}

function FireflyJar() {
  const y = heightAt(JAR_AT.x, JAR_AT.z);
  const taught = useRef((useGame.getState().quests ?? {})[FIREFLY_QUEST] === 1);
  useFrame(() => {
    if (taught.current || live.house) return;
    if (Math.hypot(live.x - JAR_AT.x, live.z - JAR_AT.z) > 1.6) return;
    useGame.getState().setQuest(FIREFLY_QUEST, 1);
    secretFound(FIREFLY_QUEST);
    taught.current = true;
    live.banner = "You learned to call the fireflies!";
    live.bannerMs = 2000;
    live.listen = "Mossbeard's lesson settles in. When the woods grow dark, the fireflies will come if you ask.";
  });
  return (
    <group position={[JAR_AT.x, y + 0.55, JAR_AT.z]}>
      <mesh>
        <cylinderGeometry args={[0.16, 0.16, 0.12, 8]} />
        {lamb("#6a4a2c", { kind: "wood" })}
      </mesh>
      <mesh position={[0, 0.22, 0]}>
        <icosahedronGeometry args={[0.16, 1]} />
        <meshBasicMaterial color="#f0e080" transparent opacity={0.55} toneMapped={false} />
      </mesh>
    </group>
  );
}

function PlayerFireflies() {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const n = 16;
  const dummy = useMemo(() => new THREE.Object3D(), []);
  useFrame(({ clock }) => {
    const m = mesh.current;
    if (!m) return;
    const on = (useGame.getState().quests ?? {})[FIREFLY_QUEST] === 1;
    const night = live.day > 0.55 || live.day < 0.08;
    const woods = inWoods(live.x, live.z, 8);
    m.visible = on && (night || woods);
    if (!m.visible) return;
    const t = clock.elapsedTime;
    for (let i = 0; i < n; i++) {
      const a = t * 0.8 + i * 0.4;
      const r = 0.7 + (i % 5) * 0.18;
      dummy.position.set(live.x + Math.cos(a) * r, live.y + 1.1 + Math.sin(t * 2 + i) * 0.25, live.z + Math.sin(a * 1.1) * r);
      dummy.scale.setScalar(0.045 + (i % 3) * 0.01);
      dummy.updateMatrix();
      m.setMatrixAt(i, dummy.matrix);
    }
    m.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, n]}>
      <icosahedronGeometry args={[1, 0]} />
      <meshBasicMaterial color="#ffe56a" toneMapped={false} />
    </instancedMesh>
  );
}

function AncientTree() {
  const y = heightAt(TREE_AT.x, TREE_AT.z);
  useEffect(() => {
    treeSolids.set("pipTree", [{ x: TREE_AT.x, z: TREE_AT.z, r: 2.8 }]);
    return () => { treeSolids.delete("pipTree"); };
  }, []);
  const near = useRef(false);
  useFrame(() => {
    const d = Math.hypot(live.x - TREE_AT.x, live.z - TREE_AT.z);
    if (d < 2.4 && !live.house) {
      live.hint = "A round door in the old tree. Maybe a secret knock would open it.";
      if (!near.current) {
        near.current = true;
        live.banner = "Pip's old hideout";
        live.bannerMs = 1500;
      }
    } else if (d > 4) near.current = false;
  });
  return (
    <group position={[TREE_AT.x, y, TREE_AT.z]} rotation={[0, -0.5, 0]}>
      <mesh position={[0, 2.4, 0]}>
        <cylinderGeometry args={[1.35, 1.7, 4.8, 10]} />
        {lamb("#4a3424", { kind: "wood" })}
      </mesh>
      <mesh position={[0, 6.2, 0]} scale={[1.3, 0.9, 1.3]}>
        <icosahedronGeometry args={[2.4, 0]} />
        {lamb("#6a3a18")}
      </mesh>
      <mesh position={[0, 1.15, 1.55]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.48, 0.52, 0.22, 12]} />
        {lamb("#3a2416", { kind: "wood" })}
      </mesh>
      <mesh position={[0, 1.15, 1.66]} rotation={[Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.4, 12]} />
        <meshBasicMaterial color="#1a120c" />
      </mesh>
    </group>
  );
}

const STONE_ORDER = [1, 0, 2];

function MossyRuins() {
  const y = heightAt(RUINS_AT.x, RUINS_AT.z);
  const lit = useRef<number[]>([]);
  const solved0 = (useGame.getState().heartsFrom ?? []).includes(HEART_ID);
  const solved = useRef(solved0);
  const stones = useMemo(() => [
    { x: RUINS_AT.x - 1.4, z: RUINS_AT.z + 0.6 },
    { x: RUINS_AT.x, z: RUINS_AT.z - 0.2 },
    { x: RUINS_AT.x + 1.4, z: RUINS_AT.z + 0.5 },
  ], []);
  const mats = [useRef<THREE.MeshBasicMaterial>(null), useRef<THREE.MeshBasicMaterial>(null), useRef<THREE.MeshBasicMaterial>(null)];
  const last = useRef(-1);
  useFrame(() => {
    if (solved.current) {
      mats.forEach((r) => { if (r.current) r.current.color.set("#7ec8ff"); });
      return;
    }
    stones.forEach((s, i) => {
      const d = Math.hypot(live.x - s.x, live.z - s.z);
      const on = lit.current.includes(i);
      if (mats[i]!.current) mats[i]!.current!.color.set(on ? "#7ec8ff" : "#3a4250");
      if (d < 0.85 && last.current !== i) {
        last.current = i;
        const next = STONE_ORDER[lit.current.length];
        if (i === next) {
          lit.current = [...lit.current, i];
          if (lit.current.length === STONE_ORDER.length) {
            solved.current = true;
            const g = useGame.getState();
            g.grantHeartContainer(HEART_ID);
            if (!(g.openedChests ?? []).includes(`pay:${MAP_ID}`)) {
              payOnce(MAP_ID, 0);
              secretFound(MAP_ID);
            }
            live.listen = "The stones glow a soft blue. Under the last one is a hidden heart, and a faded map pointing to the Far Tower.";
            live.banner = "You found a hidden heart!";
            live.bannerMs = 2000;
          }
        } else {
          lit.current = i === STONE_ORDER[0] ? [i] : [];
        }
      } else if (d > 1.2 && last.current === i) last.current = -1;
    });
  });
  useEffect(() => {
    treeSolids.set("woodsRuins", [{ x: RUINS_AT.x, z: RUINS_AT.z, r: 3.2 }]);
    return () => { treeSolids.delete("woodsRuins"); };
  }, []);
  const walls = useMemo(() => {
    const rnd = seeded(219);
    return Array.from({ length: 7 }, (_, i) => {
      const a = (i / 7) * Math.PI * 2 + 0.2;
      return { x: Math.cos(a) * 2.6, z: Math.sin(a) * 2.2, h: 0.7 + rnd() * 0.8, ry: a, s: 0.8 + rnd() * 0.4 };
    });
  }, []);
  return (
    <group position={[0, 0, 0]}>
      {walls.map((w, i) => (
        <mesh key={i} position={[RUINS_AT.x + w.x, y + w.h * 0.45, RUINS_AT.z + w.z]} rotation={[0.08, w.ry, 0.05]} scale={[w.s, 1, 0.45]}>
          <cylinderGeometry args={[0.55, 0.7, w.h, 7]} />
          {lamb("#5a5848", { kind: "stone" })}
        </mesh>
      ))}
      {[[-0.8, 0.4], [0.6, -0.5], [0.2, 0.9], [-0.4, -0.7]].map(([dx, dz], i) => (
        <mesh key={`b${i}`} position={[RUINS_AT.x + dx, y + 0.18, RUINS_AT.z + dz]} rotation={[0.4, i, 0.2]} scale={[0.55, 0.18, 0.4]}>
          <cylinderGeometry args={[0.22, 0.24, 0.16, 8]} />
          {lamb(i % 2 ? "#6a4a28" : "#4a3a22", { kind: "wood" })}
        </mesh>
      ))}
      {stones.map((s, i) => (
        <mesh key={`s${i}`} position={[s.x, heightAt(s.x, s.z) + 0.18, s.z]}>
          <cylinderGeometry args={[0.42, 0.48, 0.28, 8]} />
          <meshBasicMaterial ref={mats[i]} color={solved0 ? "#7ec8ff" : "#3a4250"} toneMapped={false} />
        </mesh>
      ))}
    </group>
  );
}

function WoodsBanner() {
  const near = useRef(false);
  useFrame((_, dt) => {
    const d = Math.hypot(live.x - WOODS_AT.x, live.z - WOODS_AT.z);
    const u = THREE.MathUtils.clamp(1 - (d - WOODS_R) / 18, 0, 1);
    stepWoodsAudio(u, dt, performance.now() / 1000);
    if (d < WOODS_R - 2 && !live.house) {
      if (!near.current) {
        near.current = true;
        live.banner = "The Dark Woods";
        live.bannerMs = 1600;
      }
    } else if (d > WOODS_R + 8) near.current = false;
  });
  return null;
}

export function DarkWoods() {
  return (
    <group name="darkWoods">
      <WoodsPines />
      <FallCarpet />
      <FallingLeaves />
      <GlowMushrooms />
      <WoodsFog />
      <WoodsBrook />
      <BearCave />
      <SleepingBear />
      <FishingBear />
      {FOX_HOMES.map((h, i) => <Fox key={i} home={h} />)}
      {SQUIRREL_HOMES.map((h, i) => <Squirrel key={i} home={h} />)}
      {OWL_PERCHES.map((p, i) => <PerchedOwl key={i} p={p} />)}
      <MushroomHouse />
      <SleepyOwl />
      <PotionStump />
      <FireflyJar />
      <PlayerFireflies />
      <AncientTree />
      <MossyRuins />
      <WoodsBanner />
    </group>
  );
}
