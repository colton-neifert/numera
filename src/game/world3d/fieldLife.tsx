/**
 * Run 209 FIELD_LIFE (Payton, 14 Nov): Numera Field should feel less empty and more colorful.
 * Colorful flower patches (real cupped heads, not box blooms) across the Field. Grass stays
 * clumped at bases of signs/houses/trees/walls — these patches are flowers only, no open-ground grass.
 * A few rabbits hop near the east deer.
 * Run 210: much wider flower carpets; Far Tower on the NE rim; three buried field caches.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { flowerHeadGeo } from "./pathProps";
import { heightAt, pathU, VX, VZ, KEEP_Z, inCastleField, treeSolids } from "./field";
import { waterU } from "./lush/waterRuns";
import { live } from "./live";
import { chaseStep, makeChase } from "./animalCalm";
import { lamb } from "./mats";
import { Instanced, seeded, type Inst } from "./hushWood";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { payOnce, secretFound } from "./discovery";
import { useGame } from "../store";
import { sampleH } from "./lush/grid";

const HEAD = flowerHeadGeo();
const STEM = (() => {
  const g = new THREE.CylinderGeometry(0.018, 0.026, 0.1, 5, 1, true).translate(0, 0.05, 0);
  g.computeVertexNormals();
  return g;
})();

function canPlant(x: number, z: number) {
  if (Math.hypot(x, z + 8) > 200) return false;
  if (inCastleField(x, z, 14) || Math.hypot(x, z - KEEP_Z) < 58) return false;
  if (Math.hypot(x - VX, z - VZ) < 52) return false;
  if (pathU(x, z) > 0.18) return false;
  if (waterU(x, z, 3) > 0) return false;
  if (Math.hypot(x - FAR_TOWER.x, z - FAR_TOWER.z) < 14) return false;
  return true;
}

/** The Far Tower sits on the north-east rim, a silhouette on the Field horizon. */
export const FAR_TOWER = { x: 164, z: 154 };

/** Run 210: wide carpets, not tiny clumps. */
const CARPET_SEEDS: [number, number][] = [
  [48, -40], [78, -28], [100, 8], [130, -20], [88, 40], [40, 20],
  [-48, -40], [-86, -24], [-110, -50], [-70, 10], [20, -40], [-20, -20],
  [60, -160], [-40, -170], [24, -200], [150, 20], [110, 60], [-90, -140],
  [70, 8], [120, -50], [40, -80], [-40, -70], [-120, -20], [20, 30],
  [160, -40], [-60, -120], [90, -140], [-20, 40], [10, -50], [135, 40],
  [-130, -80], [50, -10], [160, 50], [-100, 20], [80, -80], [-20, -150],
];

const BLOOM_COLORS = ["#e07070", "#e8c040", "#f4f0e8", "#d060a0", "#7068d0", "#f09040", "#60a0e8", "#e8e050", "#f0a0c0", "#c04040", "#f87828", "#88d0f0"];

function useFlowerLists() {
  return useMemo(() => {
    const rnd = seeded(210);
    const heads: Inst[] = [];
    const stems: Inst[] = [];
    const large: [number, number][] = [];
    const mid: [number, number][] = [];
    const place = (list: [number, number][], x: number, z: number, gap: number) => {
      if (!canPlant(x, z)) return false;
      if (large.some(([px, pz]) => Math.hypot(px - x, pz - z) < gap)) return false;
      if (mid.some(([px, pz]) => Math.hypot(px - x, pz - z) < gap * 0.6)) return false;
      list.push([x, z]);
      return true;
    };
    for (const [cx, cz] of CARPET_SEEDS) place(large, cx, cz, 22);
    for (let k = 0; k < 800 && large.length < 28; k++) {
      place(large, -160 + rnd() * 340, -210 + rnd() * 340, 22);
    }
    for (let k = 0; k < 800 && mid.length < 18; k++) {
      place(mid, -160 + rnd() * 340, -210 + rnd() * 340, 16);
    }
    const plant = (cx: number, cz: number, rad: number, n: number) => {
      const pal = BLOOM_COLORS[Math.floor(rnd() * BLOOM_COLORS.length)]!;
      const pal2 = BLOOM_COLORS[Math.floor(rnd() * BLOOM_COLORS.length)]!;
      const pal3 = BLOOM_COLORS[Math.floor(rnd() * BLOOM_COLORS.length)]!;
      for (let i = 0; i < n; i++) {
        const a = rnd() * Math.PI * 2;
        const r = Math.sqrt(rnd()) * rad;
        const x = cx + Math.cos(a) * r;
        const z = cz + Math.sin(a) * r;
        if (!canPlant(x, z)) continue;
        const y = heightAt(x, z);
        const s = 1.7 + rnd() * 1.15;
        const ry = rnd() * 6;
        const c = rnd() < 0.5 ? pal : rnd() < 0.75 ? pal2 : pal3;
        stems.push({ x, y: y - 0.01, z, sx: s, sy: s * (0.55 + rnd() * 0.2), sz: s, ry, c: "#3d6a32" });
        heads.push({ x, y: y + 0.1 * s, z, sx: s, sy: s, sz: s, ry, c });
      }
    };
    for (const [cx, cz] of large) plant(cx, cz, 10 + rnd() * 7, 110 + Math.floor(rnd() * 70));
    for (const [cx, cz] of mid) plant(cx, cz, 5 + rnd() * 4, 48 + Math.floor(rnd() * 28));
    // Light color drifts between carpets so the ground is not bare.
    for (let k = 0; k < 180; k++) {
      const x = -160 + rnd() * 340;
      const z = -210 + rnd() * 340;
      if (!canPlant(x, z)) continue;
      const y = heightAt(x, z);
      const s = 1.4 + rnd() * 0.7;
      const c = BLOOM_COLORS[Math.floor(rnd() * BLOOM_COLORS.length)]!;
      const ry = rnd() * 6;
      stems.push({ x, y: y - 0.01, z, sx: s, sy: s * 0.6, sz: s, ry, c: "#3d6a32" });
      heads.push({ x, y: y + 0.1 * s, z, sx: s, sy: s, sz: s, ry, c });
    }
    return { heads, stems };
  }, []);
}

export function FieldFlowers() {
  const lay = useFlowerLists();
  return (
    <group name="fieldFlowers">
      <Instanced geo={STEM} list={lay.stems} color="#3d6a32" />
      <Instanced geo={HEAD} list={lay.heads} color="#ffffff" />
    </group>
  );
}

const RABBIT_HOMES: { x: number; z: number }[] = [
  { x: 104, z: 6 },
  { x: 118, z: -26 },
  { x: 96, z: -18 },
];

function wrapA(a: number) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

/** A small hopping rabbit. Walking up never spooks it (same calm rule as the deer). */
function FieldRabbit({ home, hue }: { home: { x: number; z: number }; hue: string }) {
  const root = useRef<THREE.Group>(null);
  const ears = useRef<(THREE.Group | null)[]>([]);
  const body = useRef<THREE.Group>(null);
  const st = useRef({
    x: home.x,
    z: home.z,
    yaw: 0.4,
    tx: home.x,
    tz: home.z,
    mode: "sit" as "sit" | "hop" | "look" | "flee",
    hold: 1.5 + Math.random() * 2,
    phase: 0,
    lift: 0,
    chase: makeChase(),
  });
  useFrame((_, dt) => {
    const g = root.current;
    if (!g || live.house) return;
    const s = st.current;
    const dHero = Math.hypot(live.x - s.x, live.z - s.z);
    const spook = chaseStep(s.chase, dt, dHero, live.speed ?? 0);
    if (spook && s.mode !== "flee") {
      s.mode = "flee";
      const ang = Math.atan2(s.x - live.x, s.z - live.z);
      s.tx = home.x + Math.sin(ang) * 10;
      s.tz = home.z + Math.cos(ang) * 10;
    }
    s.hold -= dt;
    if (s.mode === "sit" && s.hold <= 0) {
      if (Math.random() < 0.45) {
        s.mode = "look";
        s.hold = 0.8 + Math.random() * 1.2;
      } else {
        s.mode = "hop";
        const a = Math.random() * Math.PI * 2;
        const r = 2 + Math.random() * 5;
        s.tx = home.x + Math.sin(a) * r;
        s.tz = home.z + Math.cos(a) * r;
        if (waterU(s.tx, s.tz, 3) > 0 || pathU(s.tx, s.tz) > 0.3) {
          s.tx = home.x;
          s.tz = home.z;
        }
      }
    }
    if (s.mode === "look" && s.hold <= 0) {
      s.mode = "sit";
      s.hold = 1.2 + Math.random() * 2.4;
    }
    if (s.mode === "hop" || s.mode === "flee") {
      const dx = s.tx - s.x;
      const dz = s.tz - s.z;
      const d = Math.hypot(dx, dz);
      const spd = s.mode === "flee" ? 6.5 : 3.4;
      if (d < 0.25) {
        const wasFlee = s.mode === "flee";
        s.mode = "sit";
        s.hold = wasFlee ? 0.4 : 1 + Math.random() * 2;
        s.phase = 0;
        s.lift = 0;
      } else {
        s.yaw = wrapA(s.yaw + wrapA(Math.atan2(dx, dz) - s.yaw) * Math.min(1, dt * 8));
        const step = Math.min(d, spd * dt);
        s.x += (dx / d) * step;
        s.z += (dz / d) * step;
        s.phase += dt * (s.mode === "flee" ? 14 : 11);
      }
    }
    const hop = s.mode === "hop" || s.mode === "flee" ? Math.max(0, Math.sin(s.phase)) : 0;
    s.lift += (hop * (s.mode === "flee" ? 0.28 : 0.18) - s.lift) * Math.min(1, dt * 20);
    g.position.set(s.x, sampleH(s.x, s.z) - 0.01 + s.lift, s.z);
    g.rotation.y = s.yaw;
    if (body.current) body.current.rotation.x = hop ? -0.25 : s.mode === "look" ? -0.15 : 0.08;
    ears.current.forEach((e, i) => {
      if (!e) return;
      const flick = Math.sin(performance.now() / 1000 * 1.1 + i) > 0.95 ? 0.35 : 0;
      e.rotation.z = (i ? -1 : 1) * (0.15 + flick);
      e.rotation.x = s.mode === "look" || s.mode === "flee" ? -0.15 : 0.05;
    });
  });
  const belly = "#f0e4d0";
  return (
    <group ref={root} name="fieldRabbit" scale={1.22}>
      <group ref={body}>
        <mesh position={[0, 0.16, 0.02]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[0.09, 0.1, 0.22, 6]} />
          {lamb(hue)}
        </mesh>
        <mesh position={[0, 0.16, -0.1]} scale={[1, 0.85, 0.85]} castShadow>
          <icosahedronGeometry args={[0.1, 0]} />
          {lamb(hue)}
        </mesh>
        <mesh position={[0, 0.13, 0.02]} rotation={[Math.PI / 2, 0, 0]} scale={[0.75, 1, 0.55]}>
          <cylinderGeometry args={[0.07, 0.08, 0.16, 6]} />
          {lamb(belly)}
        </mesh>
        <group position={[0, 0.2, 0.16]}>
          <mesh position={[0, 0.02, 0.02]} castShadow>
            <icosahedronGeometry args={[0.075, 0]} />
            {lamb(hue)}
          </mesh>
          <mesh position={[0, 0, 0.08]} scale={[0.8, 0.7, 1]}>
            <icosahedronGeometry args={[0.04, 0]} />
            {lamb(belly)}
          </mesh>
          {[-1, 1].map((s) => (
            <mesh key={`e${s}`} position={[s * 0.045, 0.03, 0.05]}>
              <sphereGeometry args={[0.012, 5, 4]} />
              {lamb("#120c08", { kind: "eye" })}
            </mesh>
          ))}
          {[-1, 1].map((s, i) => (
            <group
              key={`ear${s}`}
              ref={(el) => {
                ears.current[i] = el;
              }}
              position={[s * 0.03, 0.06, -0.01]}
            >
              <mesh position={[0, 0.08, 0]} scale={[0.45, 1, 0.28]}>
                <coneGeometry args={[0.045, 0.16, 5]} />
                {lamb(hue)}
              </mesh>
              <mesh position={[0, 0.07, 0.008]} scale={[0.28, 0.8, 0.12]}>
                <coneGeometry args={[0.04, 0.14, 5]} />
                {lamb("#f2c8c0")}
              </mesh>
            </group>
          ))}
        </group>
        <mesh position={[0, 0.14, -0.2]} rotation={[0.6, 0, 0]}>
          <coneGeometry args={[0.03, 0.08, 5]} />
          {lamb("#e8d0c0")}
        </mesh>
      </group>
      {([-0.05, 0.05] as const).map((x, i) => (
        <mesh key={`fl${i}`} position={[x, 0.05, 0.1]}>
          <cylinderGeometry args={[0.018, 0.016, 0.08, 5]} />
          {lamb(hue)}
        </mesh>
      ))}
      {([-0.05, 0.05] as const).map((x, i) => (
        <mesh key={`hl${i}`} position={[x, 0.06, -0.08]} rotation={[0.4, 0, 0]}>
          <cylinderGeometry args={[0.022, 0.016, 0.1, 5]} />
          {lamb(hue)}
        </mesh>
      ))}
    </group>
  );
}

export function FieldRabbits() {
  const coats = ["#d8c0a0", "#c8a078", "#e8d8c0"];
  return (
    <group name="fieldRabbits">
      {RABBIT_HOMES.map((h, i) => (
        <FieldRabbit key={i} home={h} hue={coats[i] ?? coats[0]!} />
      ))}
    </group>
  );
}


/** The Far Tower: Pip's last landmark, on the north-east rim of the Field. Story goal only; no boss fight here. */
function farTowerGeo() {
  const parts: THREE.BufferGeometry[] = [];
  const add = (g: THREE.BufferGeometry) => {
    parts.push(g.toNonIndexed());
  };
  // ~70 m: a tall original spire that can clear the north ridge from mid-Field.
  add(new THREE.CylinderGeometry(4.2, 5.1, 3.0, 10, 2).translate(0, 1.5, 0));
  add(new THREE.CylinderGeometry(1.85, 3.35, 48, 10, 6).translate(0, 27.0, 0));
  add(new THREE.CylinderGeometry(2.5, 2.55, 1.6, 10).translate(0, 22, 0));
  add(new THREE.CylinderGeometry(2.7, 2.05, 4.2, 10).translate(0, 53.0, 0));
  add(new THREE.ConeGeometry(3.0, 12, 10).translate(0, 61.1, 0));
  add(new THREE.ConeGeometry(0.42, 3.2, 6).translate(0, 68.7, 0));
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.18;
    const rib = new THREE.CylinderGeometry(0.2, 0.28, 46, 5).translate(0, 26, 0);
    rib.translate(Math.cos(a) * 2.15, 0, Math.sin(a) * 2.15);
    add(rib);
  }
  const g = mergeGeometries(parts)!;
  g.computeVertexNormals();
  parts.forEach((p) => p.dispose());
  return g;
}

export function FarTower() {
  const geo = useMemo(farTowerGeo, []);
  const aura = useRef<THREE.Mesh>(null);
  const y = heightAt(FAR_TOWER.x, FAR_TOWER.z) - 0.4;
  useEffect(() => {
    treeSolids.set("farTower", [{ x: FAR_TOWER.x, z: FAR_TOWER.z, r: 5.2 }]);
    return () => {
      treeSolids.delete("farTower");
      geo.dispose();
    };
  }, [geo]);
  const near = useRef(false);
  useFrame(({ clock }) => {
    const m = aura.current;
    if (m) {
      const u = 0.13 + Math.sin(clock.elapsedTime * 0.7) * 0.04;
      (m.material as THREE.MeshBasicMaterial).opacity = u;
      const s = 1 + Math.sin(clock.elapsedTime * 0.45) * 0.04;
      m.scale.set(s, 2.8 * s, s);
    }
    const d = Math.hypot(live.x - FAR_TOWER.x, live.z - FAR_TOWER.z);
    if (d < 80 && !live.house && !near.current) {
      near.current = true;
      live.banner = "The Far Tower";
      live.bannerMs = 1600;
    } else if (d > 100) near.current = false;
  });
  return (
    <group name="farTower" position={[FAR_TOWER.x, y, FAR_TOWER.z]}>
      <mesh geometry={geo} castShadow receiveShadow>
        <meshLambertMaterial color="#4a4558" />
      </mesh>
      {/* Faint shadowy aura: a tall soft veil, not a fight, not gore. */}
      <mesh ref={aura} position={[0, 40, 0]}>
        <sphereGeometry args={[11, 16, 12]} />
        <meshBasicMaterial color="#2a2040" transparent opacity={0.14} depthWrite={false} toneMapped={false} />
      </mesh>
    </group>
  );
}

const CACHES: { id: string; x: number; z: number; coins: number; found: string }[] = [
  { id: "field-cache-east", x: 142, z: -38, coins: 15, found: "You brush the dirt off a buried chest. Fifteen rupees, still shiny." },
  { id: "field-cache-west", x: -128, z: -36, coins: 12, found: "A little chest under the sod. Twelve rupees. Someone meant to come back." },
  { id: "field-cache-south", x: 28, z: -188, coins: 20, found: "You dig up a hidden chest. Twenty rupees, and a note with a tiny tower drawn on it." },
];

function FieldCache({ c }: { c: (typeof CACHES)[number] }) {
  const taken0 = (useGame.getState().openedChests ?? []).includes(`pay:${c.id}`);
  const [taken, setTaken] = useState(taken0);
  const glint = useRef<THREE.Mesh>(null);
  const y = heightAt(c.x, c.z);
  useFrame(({ clock }) => {
    if (glint.current) {
      glint.current.visible = !taken;
      const s = 0.7 + Math.sin(clock.elapsedTime * 3.2) * 0.2;
      glint.current.scale.setScalar(s);
    }
    if (taken || live.house) return;
    if (Math.hypot(live.x - c.x, live.z - c.z) < 1.8) {
      const n = payOnce(c.id, c.coins);
      if (n > 0) {
        secretFound(c.id);
        live.listen = c.found;
      }
      setTaken(true);
    }
  });
  return (
    <group position={[c.x, y - 0.02, c.z]}>
      {/* Earth mound, slightly opened once found. Not a box. */}
      <mesh position={[0, 0.12, 0]} scale={[1.15, 0.38, 1.05]} receiveShadow>
        <icosahedronGeometry args={[0.7, 0]} />
        {lamb("#6a5438", { kind: "dirt" })}
      </mesh>
      {taken ? (
        <mesh position={[0.45, 0.08, 0.15]} rotation={[0.4, 0.8, 0.2]} scale={[0.55, 0.12, 0.42]}>
          <cylinderGeometry args={[0.35, 0.4, 0.16, 8]} />
          {lamb("#6a4a24", { kind: "wood" })}
        </mesh>
      ) : (
        <mesh position={[0, 0.22, 0]} rotation={[0.15, 0.4, 0]}>
          <cylinderGeometry args={[0.28, 0.32, 0.14, 8]} />
          {lamb("#7a5a30", { kind: "wood" })}
        </mesh>
      )}
      <mesh ref={glint} position={[0, 0.42, 0]} visible={!taken}>
        <sphereGeometry args={[0.08, 8, 6]} />
        <meshBasicMaterial color="#ffe9a0" transparent opacity={0.85} depthWrite={false} toneMapped={false} />
      </mesh>
    </group>
  );
}

export function FieldCaches() {
  return (
    <group name="fieldCaches">
      {CACHES.map((c) => (
        <FieldCache key={c.id} c={c} />
      ))}
    </group>
  );
}
