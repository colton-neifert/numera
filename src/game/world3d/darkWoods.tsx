/**
 * Run 215 DARK_WOODS (Payton): dusky, mysterious woods on the south-west Field,
 * just north of the pond. Cooler darker canopy, soft-edged fog, smaller rounded
 * glowing mushrooms, tiny orange/red/gold leaves, Mossbeard's house and a sunken
 * library in the mossy ruins. iPad-safe: instanced meshes, emissive glow (almost
 * no real lights), few animals. Far Tower is not touched. Field outside the woods
 * is left as it is.
 */
import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { heightAt, pathU, VX, VZ, treeSolids, POND } from "./field";
import { waterU } from "./lush/waterRuns";
import { live } from "./live";
import { lamb } from "./mats";
import { seeded, type Inst } from "./hushWood";
import { payOnce, secretFound } from "./discovery";
import { useGame } from "../store";
import { stepWoodsAudio } from "./darkWoodsAudio";
import {
  WOODS_AT, WOODS_R, inRing, inWoods, HOUSE_AT, MOSSBEARD_AT, CAVE_AT, FISH_AT,
  TREE_AT, RUINS_AT, JAR_AT, POTIONS_AT, POTION_COST, POTION_MS, FIREFLY_QUEST,
  HEART_ID, MAP_ID, FOX_HOMES, SQUIRREL_HOMES, OWL_PERCHES,
} from "./darkWoodsData";

/** Soft radial disc used for fog sprites, ground shade, mushroom halos and door glow. */
let SOFT_TEX: THREE.CanvasTexture | null = null;
function softDiscTex() {
  if (SOFT_TEX) return SOFT_TEX;
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const ctx = c.getContext("2d")!;
  const grd = ctx.createRadialGradient(64, 64, 4, 64, 64, 64);
  grd.addColorStop(0, "rgba(255,255,255,1)");
  grd.addColorStop(0.35, "rgba(255,255,255,0.55)");
  grd.addColorStop(0.7, "rgba(255,255,255,0.12)");
  grd.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = grd;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  SOFT_TEX = tex;
  return tex;
}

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
  parts.push(tint(trunk, "#4a3828"));
  const tiers = 5;
  for (let i = 0; i < tiers; i++) {
    const u = i / (tiers - 1);
    const r = (2.15 - u * 1.55) * (0.92 + rnd() * 0.16);
    const th = 2.4 - u * 0.45;
    const y = h * 0.28 + u * h * 0.62;
    const cone = new THREE.ConeGeometry(r, th, 8, 1, true);
    cone.translate(0, y, 0);
    const green = u > 0.7 ? "#3e6254" : u > 0.35 ? "#325448" : "#27463e";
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
  if (Math.hypot(x - CAVE_AT.x, z - CAVE_AT.z) < 7.4) return false;
  if (Math.hypot(x - TREE_AT.x, z - TREE_AT.z) < 5.5) return false;
  if (Math.hypot(x - RUINS_AT.x, z - RUINS_AT.z) < 8.6) return false;
  if (Math.hypot(x - MOSSBEARD_AT.x, z - MOSSBEARD_AT.z) < 4) return false;
  for (const f of FOX_HOMES) {
    if (Math.hypot(x - f.x, z - f.z) < 3.6) return false;
  }
  // Open little viewing pads so landmark shots are not eaten by a pine trunk.
  for (const p of [{ x: -122, z: -132, r: 3.2 }, { x: -118, z: -131, r: 2.6 }, { x: -107, z: -163, r: 2.4 }, { x: -131, z: -158, r: 2.6 }]) {
    if (Math.hypot(x - p.x, z - p.z) < p.r) return false;
  }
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
      if (spots.some((s) => Math.hypot(s.x - x, s.z - z) < 3.45)) return;
      const y = heightAt(x, z);
      const s = 0.95 + rnd() * 0.55;
      const kind = Math.floor(rnd() * 3);
      bins[kind]!.push({ x, y, z, sx: s, sy: s * (0.95 + rnd() * 0.2), sz: s, ry: rnd() * 6, c: "#1e3826" });
      spots.push({ x, z, r: 1.1 * s });
    };
    for (let i = 0; i < 120; i++) {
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

function leafGeo() {
  const g = new THREE.ConeGeometry(0.07, 0.16, 5, 1);
  g.rotateX(Math.PI / 2);
  g.scale(1, 0.16, 1.25);
  g.computeVertexNormals();
  return g;
}

const LEAF_COLS = ["#d06028", "#c43a22", "#e09030", "#c87820", "#e8a040", "#b83818"];

function FallCarpet() {
  const geo = useMemo(() => leafGeo(), []);
  const list = useMemo(() => {
    const rnd = seeded(215);
    const out: { x: number; y: number; z: number; sx: number; sy: number; sz: number; rx: number; ry: number; rz: number; c: string }[] = [];
    for (let i = 0; i < 340; i++) {
      const a = rnd() * Math.PI * 2;
      const r = Math.sqrt(rnd()) * (WOODS_R - 1);
      const x = WOODS_AT.x + Math.cos(a) * r;
      const z = WOODS_AT.z + Math.sin(a) * r;
      if (!inWoods(x, z, -0.5) || waterU(x, z, 2) > 0) continue;
      if (Math.hypot(x - HOUSE_AT.x, z - HOUSE_AT.z) < 3.5) continue;
      const s = 0.45 + rnd() * 0.55;
      out.push({
        x, y: heightAt(x, z) + 0.015, z,
        sx: s * (0.85 + rnd() * 0.3), sy: s, sz: s * (0.9 + rnd() * 0.3),
        rx: (rnd() - 0.5) * 0.4, ry: rnd() * 6, rz: (rnd() - 0.5) * 0.35,
        c: LEAF_COLS[Math.floor(rnd() * LEAF_COLS.length)]!,
      });
    }
    return out;
  }, []);
  const ref = useRef<THREE.InstancedMesh>(null);
  useEffect(() => {
    const m = ref.current;
    if (!m) return;
    const o = new THREE.Object3D();
    const cols = new Float32Array(list.length * 3);
    const c = new THREE.Color();
    list.forEach((p, i) => {
      o.position.set(p.x, p.y, p.z);
      o.rotation.set(p.rx, p.ry, p.rz);
      o.scale.set(p.sx, p.sy, p.sz);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
      c.set(p.c);
      cols[i * 3] = c.r;
      cols[i * 3 + 1] = c.g;
      cols[i * 3 + 2] = c.b;
    });
    m.instanceMatrix.needsUpdate = true;
    m.instanceColor = new THREE.InstancedBufferAttribute(cols, 3);
    m.computeBoundingSphere();
  }, [list]);
  useEffect(() => () => geo.dispose(), [geo]);
  return (
    <instancedMesh ref={ref} args={[geo, undefined, list.length]} frustumCulled={false}>
      <meshLambertMaterial />
    </instancedMesh>
  );
}

function FallingLeaves() {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const geo = useMemo(() => leafGeo(), []);
  const n = 22;
  const seeds = useMemo(() => Array.from({ length: n }, (_, i) => ({
    a: i * 1.7, r: 6 + (i % 7) * 3.2, y: 3 + (i % 5) * 1.4, s: 0.4 + (i % 3) * 0.12, w: 0.3 + (i % 4) * 0.08,
    c: LEAF_COLS[i % LEAF_COLS.length]!,
  })), []);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  useEffect(() => {
    const m = mesh.current;
    if (!m) return;
    const cols = new Float32Array(n * 3);
    const c = new THREE.Color();
    seeds.forEach((s, i) => {
      c.set(s.c);
      cols[i * 3] = c.r;
      cols[i * 3 + 1] = c.g;
      cols[i * 3 + 2] = c.b;
    });
    m.instanceColor = new THREE.InstancedBufferAttribute(cols, 3);
  }, [seeds]);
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
  useEffect(() => () => geo.dispose(), [geo]);
  return (
    <instancedMesh ref={mesh} args={[geo, undefined, n]} castShadow={false}>
      <meshLambertMaterial />
    </instancedMesh>
  );
}

const SHROOM_COLS = ["#6a38c8", "#2a88c8", "#d05628", "#2ea05a", "#c89020", "#d04888"];

function capGeo(spotted: boolean) {
  const cap = new THREE.IcosahedronGeometry(0.22, 1);
  cap.scale(1.05, 0.52, 1.05);
  cap.translate(0, 0.4, 0);
  const parts: THREE.BufferGeometry[] = [cap];
  if (spotted) {
    [[0.08, 0.48, 0.06], [-0.1, 0.46, 0.04], [0.02, 0.5, -0.1]].forEach(([x, y, z], i) => {
      const s = new THREE.IcosahedronGeometry(0.035 + i * 0.008, 0);
      s.translate(x, y, z);
      parts.push(s);
    });
  }
  const g = parts.length === 1 ? cap : mergeGeometries(parts)!;
  if (parts.length > 1) parts.forEach((p) => p.dispose());
  g.computeVertexNormals();
  return g;
}

function GlowMushrooms() {
  const underRef = useRef<THREE.InstancedMesh>(null);
  const stemRef = useRef<THREE.InstancedMesh>(null);
  const haloRef = useRef<THREE.InstancedMesh>(null);
  const spots = useMemo(() => {
    const rnd = seeded(216);
    const out: { x: number; z: number; y: number; s: number; spotted: boolean; c: THREE.Color }[] = [];
    const plant = (x: number, z: number, s: number, col: string, spotted: boolean) => {
      if (waterU(x, z, 2) > 0 || !inRing(x, z, 196)) return;
      out.push({ x, z, y: heightAt(x, z), s, spotted, c: new THREE.Color(col) });
    };
    const cluster: [number, number][] = [[-108, -150], [-110, -149], [-106, -151], [-109, -147], [-111, -152], [-104, -148], [-107, -153]];
    cluster.forEach(([x, z], i) => plant(x, z, 0.85 + (i % 3) * 0.22, SHROOM_COLS[i % SHROOM_COLS.length]!, i % 2 === 0));
    for (let i = 0; i < 48; i++) {
      const a = rnd() * Math.PI * 2;
      const r = 4 + Math.sqrt(rnd()) * (WOODS_R - 6);
      const x = WOODS_AT.x + Math.cos(a) * r;
      const z = WOODS_AT.z + Math.sin(a) * r;
      if (!inWoods(x, z, -3) || waterU(x, z, 2) > 0) continue;
      if (Math.hypot(x - HOUSE_AT.x, z - HOUSE_AT.z) < 4) continue;
      plant(x, z, 0.58 + rnd() * 0.55, SHROOM_COLS[Math.floor(rnd() * SHROOM_COLS.length)]!, rnd() > 0.55);
    }
    [[-108, -147], [-114, -154], [-102, -151]].forEach(([x, z], i) => {
      plant(x, z, 1.35 + i * 0.12, SHROOM_COLS[(i + 2) % SHROOM_COLS.length]!, true);
    });
    return out;
  }, []);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const cap = useMemo(() => capGeo(false), []);
  const creamSpots = useMemo(() => {
    const parts = [[0.08, 0.48, 0.06], [-0.1, 0.46, 0.04], [0.02, 0.5, -0.1]].map(([x, y, z], i) => {
      const s = new THREE.IcosahedronGeometry(0.035 + (i as number) * 0.008, 0);
      s.translate(x as number, y as number, z as number);
      return s;
    });
    const g = mergeGeometries(parts)!;
    parts.forEach((p) => p.dispose());
    return g;
  }, []);
  const stem = useMemo(() => {
    const g = new THREE.CylinderGeometry(0.045, 0.07, 0.32, 7);
    g.translate(0, 0.16, 0);
    return g;
  }, []);
  const under = useMemo(() => {
    const g = new THREE.IcosahedronGeometry(0.2, 0);
    g.scale(1, 0.2, 1);
    g.translate(0, 0.36, 0);
    return g;
  }, []);
  const halo = useMemo(() => new THREE.PlaneGeometry(1, 1), []);
  const plain = useMemo(() => spots.map((s, i) => ({ s, i })).filter((x) => !x.s.spotted), [spots]);
  const spotted = useMemo(() => spots.map((s, i) => ({ s, i })).filter((x) => x.s.spotted), [spots]);
  const capA = useRef<THREE.InstancedMesh>(null);
  const capB = useRef<THREE.InstancedMesh>(null);
  const speckRef = useRef<THREE.InstancedMesh>(null);

  const paint = (m: THREE.InstancedMesh | null, items: { s: (typeof spots)[number]; i: number }[], glowAt: (s: (typeof spots)[number]) => number, mode: "cap" | "under" | "stem" | "halo", cam?: THREE.Camera) => {
    if (!m) return;
    const tmp = new THREE.Color();
    if (!m.instanceColor) m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(items.length * 3), 3);
    items.forEach((it, j) => {
      const s = it.s;
      const glow = glowAt(s);
      dummy.position.set(s.x, s.y, s.z);
      if (mode === "halo" && cam) {
        dummy.scale.setScalar(s.s * (0.9 + glow * 0.7));
        dummy.quaternion.copy(cam.quaternion);
      } else {
        dummy.scale.setScalar(s.s);
        dummy.rotation.set(0, it.i * 0.7, 0);
      }
      dummy.updateMatrix();
      m.setMatrixAt(j, dummy.matrix);
      if (mode === "stem") tmp.set("#e6dcc4");
      else if (mode === "under") tmp.copy(s.c).multiplyScalar(0.35);
      else if (mode === "halo") tmp.copy(s.c).lerp(new THREE.Color("#fff4c8"), 0.25).multiplyScalar(0.7 + glow);
      else tmp.copy(s.c).lerp(new THREE.Color("#fff4c8"), glow * 0.45).multiplyScalar(0.7 + glow * 0.85);
      m.instanceColor!.setXYZ(j, tmp.r, tmp.g, tmp.b);
    });
    m.instanceMatrix.needsUpdate = true;
    m.instanceColor!.needsUpdate = true;
  };

  useFrame(({ camera }) => {
    const glowAt = (s: (typeof spots)[number]) => THREE.MathUtils.clamp(1 - Math.hypot(live.x - s.x, live.z - s.z) / 7.5, 0, 1);
    paint(capA.current, plain, glowAt, "cap");
    paint(capB.current, spotted, glowAt, "cap");
    paint(underRef.current, spots.map((s, i) => ({ s, i })), glowAt, "under");
    paint(stemRef.current, spots.map((s, i) => ({ s, i })), glowAt, "stem");
    paint(haloRef.current, spots.map((s, i) => ({ s, i })), glowAt, "halo", camera);
    paint(speckRef.current, spotted, glowAt, "stem");
  });
  useEffect(() => () => {
    cap.dispose();
    creamSpots.dispose();
    stem.dispose();
    under.dispose();
    halo.dispose();
  }, [cap, creamSpots, stem, under, halo]);
  const tex = softDiscTex();
  return (
    <group name="glowMushrooms">
      {plain.length ? (
        <instancedMesh ref={capA} args={[cap, undefined, plain.length]}>
          <meshLambertMaterial emissive="#1a1210" emissiveIntensity={0.55} />
        </instancedMesh>
      ) : null}
      {spotted.length ? (
        <instancedMesh ref={capB} args={[cap, undefined, spotted.length]}>
          <meshLambertMaterial emissive="#1a1210" emissiveIntensity={0.55} />
        </instancedMesh>
      ) : null}
      {spotted.length ? (
        <instancedMesh ref={speckRef} args={[creamSpots, undefined, spotted.length]}>
          <meshLambertMaterial />
        </instancedMesh>
      ) : null}
      <instancedMesh ref={underRef} args={[under, undefined, spots.length]}>
        <meshLambertMaterial />
      </instancedMesh>
      <instancedMesh ref={stemRef} args={[stem, undefined, spots.length]}>
        <meshLambertMaterial />
      </instancedMesh>
      <instancedMesh ref={haloRef} args={[halo, undefined, spots.length]} frustumCulled={false}>
        <meshBasicMaterial map={tex} transparent opacity={0.55} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
      </instancedMesh>
    </group>
  );
}

function WoodsShade() {
  const tex = softDiscTex();
  const pads = useMemo(() => {
    const spots = [
      WOODS_AT,
      { x: WOODS_AT.x - 10, z: WOODS_AT.z },
      { x: WOODS_AT.x - 6, z: WOODS_AT.z + 8 },
      { x: HOUSE_AT.x + 4, z: HOUSE_AT.z + 4 },
      { x: RUINS_AT.x, z: RUINS_AT.z },
    ];
    return spots
      .filter((p) => inWoods(p.x, p.z, -2) && Math.hypot(p.x - POND.x, p.z - POND.z) > POND.r + 28)
      .map((p) => ({ x: p.x, z: p.z, y: heightAt(p.x, p.z) + 0.03, s: 10 }));
  }, []);
  return (
    <group name="woodsShade">
      {pads.map((p, i) => (
        <mesh key={i} position={[p.x, p.y, p.z]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={-1}>
          <planeGeometry args={[p.s, p.s]} />
          <meshBasicMaterial map={tex} color={i === 0 ? "#152824" : "#0e1c22"} transparent opacity={i === 0 ? 0.36 : 0.22} depthWrite={false} alphaTest={0.12} />
        </mesh>
      ))}
    </group>
  );
}

function WoodsFog() {
  const tex = softDiscTex();
  const cards = useMemo(() => {
    const rnd = seeded(217);
    const out: { x: number; z: number; y: number; sx: number; sy: number }[] = [];
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2 + rnd() * 0.4;
      const r = 8 + rnd() * 16;
      const x = WOODS_AT.x + Math.cos(a) * r;
      const z = WOODS_AT.z + Math.sin(a) * r;
      if (!inRing(x, z, 196)) continue;
      if (Math.hypot(x - POND.x, z - POND.z) < POND.r + 28) continue;
      if (z < POND.z + 20) continue;
      out.push({ x, z, y: heightAt(x, z) + 0.55 + rnd() * 0.4, sx: 4.2 + rnd() * 2.2, sy: 2.1 + rnd() * 1.1 });
    }
    return out;
  }, []);
  const refs = useRef<(THREE.Sprite | null)[]>([]);
  useFrame(({ clock, camera }) => {
    const t = clock.elapsedTime;
    cards.forEach((c, i) => {
      const s = refs.current[i];
      if (!s) return;
      const d = camera.position.distanceTo(s.position);
      s.visible = d > 8;
      if (!s.visible) return;
      const k = THREE.MathUtils.clamp((d - 8) / 6, 0, 1);
      s.position.x = c.x + Math.sin(t * 0.08 + i) * 0.35;
      s.position.y = c.y + Math.sin(t * 0.12 + i * 0.7) * 0.12;
      s.scale.set(c.sx * k, c.sy * k, 1);
    });
  });
  return (
    <group name="woodsFog">
      {cards.map((c, i) => (
        <sprite
          key={i}
          ref={(el) => { refs.current[i] = el; }}
          position={[c.x, c.y, c.z]}
          scale={[c.sx, c.sy, 1]}
        >
          <spriteMaterial map={tex} color="#b4c6c8" transparent opacity={0.16} depthWrite={false} toneMapped={false} alphaTest={0.08} />
        </sprite>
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
    if (live.shotCam) s.hide = 0;
    else {
      const d = Math.hypot(live.x - s.x, live.z - s.z);
      if (d < 9) s.hide = Math.min(1, s.hide + dt * 1.6);
      else s.hide = Math.max(0, s.hide - dt * 0.45);
    }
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
  // Local to the mushroom house: front of the cap, facing the glowing door.
  const y0 = 4.38;
  const ref = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    const g = ref.current;
    if (!g) return;
    g.position.y = y0 + Math.sin(clock.elapsedTime * 0.7) * 0.03;
  });
  return (
    <group ref={ref} position={[0.15, y0, 2.15]} rotation={[0, 0, 0]} scale={1.7}>
      <mesh>
        <icosahedronGeometry args={[0.22, 1]} />
        {lamb("#6a5a40")}
      </mesh>
      {/* Run 220: a pale heart-shaped face disc with sleepy closed eyes, so the owl reads from the meet camera. */}
      <mesh position={[0, 0.04, 0.17]} scale={[1.05, 0.95, 0.35]}>
        <icosahedronGeometry args={[0.15, 1]} />
        {lamb("#f2e8d2")}
      </mesh>
      {[-1, 1].map((sd) => (
        <mesh key={`eye${sd}`} position={[sd * 0.065, 0.07, 0.225]} rotation={[0, 0, Math.PI]}>
          <torusGeometry args={[0.04, 0.012, 4, 10, Math.PI]} />
          <meshBasicMaterial color="#1a120a" />
        </mesh>
      ))}
      {[-1, 1].map((sd) => (
        <mesh key={`tuft${sd}`} position={[sd * 0.12, 0.22, 0.02]} rotation={[0, 0, -sd * 0.35]}>
          <coneGeometry args={[0.045, 0.12, 5]} />
          {lamb("#5a4a32")}
        </mesh>
      ))}
      <mesh position={[0, 0.0, 0.235]} rotation={[Math.PI / 2, 0, 0]}>
        <coneGeometry args={[0.03, 0.07, 5]} />
        {lamb("#e09030")}
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * 0.16, 0.02, 0]} rotation={[0.2, 0, s * 0.45]} scale={[0.75, 0.22, 0.5]}>
          <icosahedronGeometry args={[0.16, 0]} />
          {lamb("#5a4a32")}
        </mesh>
      ))}
    </group>
  );
}

function BearMesh({ pose }: { pose: "sleep" | "fish" }) {
  return (
    <group rotation={pose === "sleep" ? [0.15, 0, 0.28] : [0, 0, 0]}>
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
  const y = heightAt(CAVE_AT.x + 1.55, CAVE_AT.z + 2.7);
  const ref = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    const g = ref.current;
    if (!g) return;
    const b = 0.98 + Math.sin(clock.elapsedTime * 1.1) * 0.03;
    g.scale.set(1, b, 1);
  });
  return (
    <group ref={ref} position={[CAVE_AT.x + 1.55, y, CAVE_AT.z + 2.7]} rotation={[0, -Math.PI / 2, 0]} scale={1.25}>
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
  const discs = useMemo(() => {
    const raw: [number, number][] = [
      [-112, -150], [-110, -153], [-108, -156], [-107, -159], [-106, -161], [FISH_AT.x, FISH_AT.z],
    ];
    const pts = raw.filter(([x, z]) => inRing(x, z, 197)).map(([x, z]) => ({ x, z, y: heightAt(x, z) - 0.05 }));
    const out: { x: number; y: number; z: number; r: number }[] = [];
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i]!;
      out.push({ x: p.x, y: p.y, z: p.z, r: 0.7 });
      const n = pts[i + 1];
      if (!n) continue;
      for (const u of [0.33, 0.66]) {
        out.push({ x: p.x + (n.x - p.x) * u, y: p.y + (n.y - p.y) * u, z: p.z + (n.z - p.z) * u, r: 0.62 });
      }
    }
    return out;
  }, []);
  return (
    <group name="woodsBrook">
      {discs.map((p, i) => (
        <mesh key={i} position={[p.x, p.y, p.z]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[p.r, 12]} />
          <meshLambertMaterial color="#3a6a88" transparent opacity={0.72} />
        </mesh>
      ))}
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
        <meshLambertMaterial color="#c44a6a" emissive="#6a2038" emissiveIntensity={0.4} />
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
        <meshBasicMaterial color="#c87828" toneMapped={false} />
      </mesh>
      <mesh position={[0, 1.15, 1.58]} rotation={[Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.32, 12]} />
        <meshBasicMaterial color="#ffe08a" toneMapped={false} />
      </mesh>
      {[[-0.85, 1.7, 1.2], [0.85, 1.7, 1.2]].map(([x, yy, z], i) => (
        <group key={i} position={[x, yy, z]} rotation={[0, i ? -0.3 : 0.3, 0]}>
          <mesh>
            <circleGeometry args={[0.24, 10]} />
            <meshBasicMaterial color="#ffd878" toneMapped={false} />
          </mesh>
          <sprite position={[0, 0, 0.12]} scale={[0.85, 0.85, 1]}>
            <spriteMaterial map={softDiscTex()} color="#ffc060" transparent opacity={0.55} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
          </sprite>
        </group>
      ))}
      <sprite position={[0, 1.15, 1.85]} scale={[1.6, 1.6, 1]}>
        <spriteMaterial map={softDiscTex()} color="#ffb050" transparent opacity={0.5} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
      </sprite>
      <mesh position={[0, 0.04, 2.1]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[1.3, 12]} />
        <meshBasicMaterial map={softDiscTex()} color="#ff9a40" transparent opacity={0.28} depthWrite={false} toneMapped={false} />
      </mesh>
      <SleepyOwl />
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

function bookGeo() {
  const g = new THREE.CylinderGeometry(0.11, 0.11, 0.26, 8);
  g.rotateZ(Math.PI / 2);
  g.scale(0.32, 1, 0.78);
  g.computeVertexNormals();
  return g;
}

const BOOK_COLS = ["#6a3a22", "#4a3a28", "#7a4a28", "#3a4a5a", "#5a2a28", "#4a4a28"];

function MossyRuins() {
  const y = heightAt(RUINS_AT.x, RUINS_AT.z);
  const lit = useRef<number[]>([]);
  const solved0 = (useGame.getState().heartsFrom ?? []).includes(HEART_ID);
  const solved = useRef(solved0);
  const stones = useMemo(() => [
    { x: RUINS_AT.x - 1.55, z: RUINS_AT.z + 0.85 },
    { x: RUINS_AT.x, z: RUINS_AT.z - 0.35 },
    { x: RUINS_AT.x + 1.55, z: RUINS_AT.z + 0.75 },
  ], []);
  const mats = [useRef<THREE.MeshBasicMaterial>(null), useRef<THREE.MeshBasicMaterial>(null), useRef<THREE.MeshBasicMaterial>(null)];
  const last = useRef(-1);
  const floatGrp = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (floatGrp.current) {
      floatGrp.current.children.forEach((ch, i) => {
        ch.position.y = y + 0.95 + i * 0.22 + Math.sin(t * 0.7 + i * 1.3) * 0.12;
        ch.rotation.y = t * 0.25 + i;
        ch.rotation.z = Math.sin(t * 0.4 + i) * 0.15;
      });
    }
    if (solved.current) {
      mats.forEach((r) => { if (r.current) r.current.color.set("#7ec8ff"); });
      return;
    }
    stones.forEach((s, i) => {
      const d = Math.hypot(live.x - s.x, live.z - s.z);
      const on = lit.current.includes(i);
      if (mats[i]!.current) mats[i]!.current!.color.set(on ? "#7ec8ff" : "#3a4a58");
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
            live.listen = "The stones glow a soft blue. Under the last one is a hidden heart, and a faded map pointing under the lake.";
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
    treeSolids.set("woodsRuins", [{ x: RUINS_AT.x, z: RUINS_AT.z, r: 3.4 }]);
    return () => { treeSolids.delete("woodsRuins"); };
  }, []);
  const walls = useMemo(() => {
    const rnd = seeded(219);
    return Array.from({ length: 8 }, (_, i) => {
      const a = (i / 8) * Math.PI * 2 + 0.15;
      return {
        x: Math.cos(a) * 2.8, z: Math.sin(a) * 2.35,
        h: 1.35 + rnd() * 0.95, ry: a + (rnd() - 0.5) * 0.2,
        s: 0.85 + rnd() * 0.35, sink: 0.45 + rnd() * 0.2,
        moss: rnd() > 0.45,
      };
    });
  }, []);
  const stacks = useMemo(() => {
    const rnd = seeded(221);
    const out: { x: number; z: number; n: number; ry: number }[] = [];
    for (let i = 0; i < 6; i++) {
      const a = rnd() * Math.PI * 2;
      const r = 0.6 + rnd() * 1.8;
      out.push({ x: Math.cos(a) * r, z: Math.sin(a) * r, n: 2 + Math.floor(rnd() * 4), ry: rnd() * 6 });
    }
    return out;
  }, []);
  const tex = softDiscTex();
  const book = useMemo(() => bookGeo(), []);
  useEffect(() => () => book.dispose(), [book]);
  return (
    <group position={[0, 0, 0]}>
      <mesh position={[RUINS_AT.x, y + 0.02, RUINS_AT.z]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[5.6, 4.8]} />
        <meshBasicMaterial map={tex} color="#1a2a22" transparent opacity={0.32} depthWrite={false} alphaTest={0.1} />
      </mesh>
      {walls.map((w, i) => (
        <group key={i} position={[RUINS_AT.x + w.x, y + w.h * (0.5 - w.sink * 0.35), RUINS_AT.z + w.z]} rotation={[0.04, w.ry, 0.06 * ((i % 2) * 2 - 1)]}>
          <mesh scale={[w.s * 1.05, 1, 0.38]}>
            <cylinderGeometry args={[0.48, 0.7, w.h, 8]} />
            {lamb(w.moss ? "#3d5344" : "#5a5848", { kind: "stone" })}
          </mesh>
          <mesh position={[0, w.h * 0.42, 0]} scale={[w.s * 0.7, 0.28, 0.45]}>
            <icosahedronGeometry args={[0.55, 0]} />
            {lamb(w.moss ? "#3a5844" : "#4a4a42", { kind: "stone" })}
          </mesh>
          <mesh position={[0.08, w.h * 0.05, 0.18]} scale={[0.7, 0.22, 0.5]}>
            <icosahedronGeometry args={[0.48, 0]} />
            {lamb("#2e5a38")}
          </mesh>
          {w.moss ? (
            <mesh position={[-0.1, w.h * 0.28, 0.16]} scale={[0.6, 0.2, 0.4]}>
              <icosahedronGeometry args={[0.42, 0]} />
              {lamb("#356a40")}
            </mesh>
          ) : null}
        </group>
      ))}
      {/* Shelves with rows of book spines, plus one broken/leaning case. */}
      {[[-1.15, 0.35, 0.08, 0], [0.95, -0.55, -0.12, 0.85]].map(([dx, dz, lean, yaw], i) => (
        <group key={`sh${i}`} position={[RUINS_AT.x + dx, y, RUINS_AT.z + dz]} rotation={[0, yaw, lean]}>
          {[-0.52, 0.52].map((px) => (
            <mesh key={px} position={[px, 0.7, 0]}>
              <cylinderGeometry args={[0.055, 0.07, 1.4, 6]} />
              {lamb("#5a3a22", { kind: "wood" })}
            </mesh>
          ))}
          {[0.32, 0.68, 1.04].map((py, k) => (
            <group key={k} position={[0, py - (i === 1 && k === 2 ? 0.5 : 0), i === 1 && k === 2 ? 0.28 : 0]} rotation={[0, 0, i === 1 && k === 2 ? 0.95 : 0]}>
              <mesh rotation={[0, 0, Math.PI / 2]}>
                <cylinderGeometry args={[0.04, 0.04, 1.12, 6]} />
                {lamb(k === 2 && i === 1 ? "#4a3020" : "#6a4a28", { kind: "wood" })}
              </mesh>
              {i === 1 && k === 2 ? null : Array.from({ length: 8 }, (_, b) => (
                <mesh key={b} position={[-0.42 + b * 0.12, 0.12, 0]} rotation={[0, 0, 0]}>
                  <cylinderGeometry args={[0.035, 0.04, 0.2 + (b % 3) * 0.04, 6]} />
                  {lamb(BOOK_COLS[(i + k + b) % BOOK_COLS.length]!, { kind: "wood" })}
                </mesh>
              ))}
            </group>
          ))}
        </group>
      ))}
      {stacks.map((st, i) => (
        <group key={`st${i}`} position={[RUINS_AT.x + st.x, y, RUINS_AT.z + st.z]} rotation={[0, st.ry, 0]}>
          {Array.from({ length: st.n }, (_, k) => (
            <mesh key={k} geometry={book} position={[0, 0.08 + k * 0.1, 0]} rotation={[0, k * 0.18, 0]} scale={[1.15, 1.15, 1 + (k % 3) * 0.1]}>
              {lamb(BOOK_COLS[(i + k) % BOOK_COLS.length]!, { kind: "wood" })}
            </mesh>
          ))}
        </group>
      ))}
      <group ref={floatGrp}>
        {[[-0.5, 0.4, "#c8a050"], [0.6, -0.3, "#50a0c8"], [0.1, 0.9, "#80c870"], [-0.9, -0.5, "#d09060"]].map(([dx, dz, col], i) => (
          <mesh key={`fb${i}`} geometry={book} position={[RUINS_AT.x + Number(dx), y + 1.1, RUINS_AT.z + Number(dz)]} scale={1.05}>
            <meshStandardMaterial color={String(col)} emissive={String(col)} emissiveIntensity={0.55} roughness={0.45} toneMapped={false} />
          </mesh>
        ))}
      </group>
      {stones.map((s, i) => (
        <group key={`s${i}`} position={[s.x, heightAt(s.x, s.z), s.z]}>
          <mesh position={[0, 0.22, 0]}>
            <cylinderGeometry args={[0.4, 0.48, 0.42, 8]} />
            <meshBasicMaterial ref={mats[i]} color={solved0 ? "#7ec8ff" : "#3a4a58"} toneMapped={false} />
          </mesh>
          <sprite position={[0, 0.28, 0]} scale={[1.15, 1.15, 1]}>
            <spriteMaterial map={tex} color="#7ec8ff" transparent opacity={solved0 ? 0.55 : 0.22} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
          </sprite>
        </group>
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
      <WoodsShade />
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
      <PotionStump />
      <FireflyJar />
      <PlayerFireflies />
      <AncientTree />
      <MossyRuins />
      <WoodsBanner />
    </group>
  );
}
