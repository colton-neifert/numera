/**
 * Run 209 FIELD_LIFE (Payton, 14 Nov): Numera Field should feel less empty and more colorful.
 * Colorful flower patches (real cupped heads, not box blooms) across the Field. Grass stays
 * clumped at bases of signs/houses/trees/walls — these patches are flowers only, no open-ground grass.
 * A few rabbits hop near the east deer. Mini games, caves, chests and grottos are later.
 */
import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { flowerHeadGeo } from "./pathProps";
import { heightAt, pathU, VX, VZ, KEEP_Z, inCastleField } from "./field";
import { waterU } from "./lush/waterRuns";
import { live } from "./live";
import { chaseStep, makeChase } from "./animalCalm";
import { lamb } from "./mats";
import { Instanced, seeded, type Inst } from "./hushWood";
import { sampleH } from "./lush/grid";

const HEAD = flowerHeadGeo();
const STEM = (() => {
  const g = new THREE.CylinderGeometry(0.014, 0.02, 0.14, 5, 1, true).translate(0, 0.07, 0);
  g.computeVertexNormals();
  return g;
})();

function canPlant(x: number, z: number) {
  if (Math.hypot(x, z + 8) > 200) return false;
  if (inCastleField(x, z, 14) || Math.hypot(x, z - KEEP_Z) < 58) return false;
  if (Math.hypot(x - VX, z - VZ) < 52) return false;
  if (pathU(x, z) > 0.18) return false;
  if (waterU(x, z, 3) > 0) return false;
  return true;
}

const PATCH_HOMES: [number, number][] = [
  [48, -40],
  [78, -28],
  [100, 8],
  [130, -20],
  [88, 40],
  [40, 20],
  [-48, -40],
  [-86, -24],
  [-110, -50],
  [-70, 10],
  [20, -40],
  [-20, -20],
  [60, -160],
  [-40, -170],
  [24, -200],
  [150, 20],
  [110, 60],
  [-90, -140],
];

const BLOOM_COLORS = ["#e07070", "#e8c040", "#f4f0e8", "#d060a0", "#7068d0", "#f09040", "#60a0e8", "#e8e050", "#f0a0c0", "#c04040"];

function useFlowerLists() {
  return useMemo(() => {
    const rnd = seeded(209);
    const heads: Inst[] = [];
    const stems: Inst[] = [];
    const centers: [number, number][] = [];
    for (const [cx, cz] of PATCH_HOMES) {
      if (canPlant(cx, cz)) centers.push([cx, cz]);
    }
    for (let k = 0; k < 400 && centers.length < 22; k++) {
      const x = -150 + rnd() * 320;
      const z = -210 + rnd() * 320;
      if (!canPlant(x, z)) continue;
      if (centers.some(([px, pz]) => Math.hypot(px - x, pz - z) < 22)) continue;
      centers.push([x, z]);
    }
    for (const [cx, cz] of centers) {
      const n = 14 + Math.floor(rnd() * 10);
      const pal = BLOOM_COLORS[Math.floor(rnd() * BLOOM_COLORS.length)]!;
      const pal2 = BLOOM_COLORS[Math.floor(rnd() * BLOOM_COLORS.length)]!;
      const pal3 = BLOOM_COLORS[Math.floor(rnd() * BLOOM_COLORS.length)]!;
      for (let i = 0; i < n; i++) {
        const a = rnd() * Math.PI * 2;
        const r = Math.sqrt(rnd()) * 1.7;
        const x = cx + Math.cos(a) * r;
        const z = cz + Math.sin(a) * r;
        if (!canPlant(x, z)) continue;
        const y = heightAt(x, z);
        const s = 1.35 + rnd() * 0.9;
        const ry = rnd() * 6;
        const c = rnd() < 0.5 ? pal : rnd() < 0.75 ? pal2 : pal3;
        stems.push({ x, y: y - 0.01, z, sx: s, sy: s * (0.7 + rnd() * 0.25), sz: s, ry, c: "#3d6a32" });
        heads.push({ x, y: y + 0.13 * s, z, sx: s, sy: s, sz: s, ry, c });
      }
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
    <group ref={root} name="fieldRabbit" scale={0.92}>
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
