/**
 * Run 209 FIELD_LIFE (Payton, 14 Nov): Numera Field should feel less empty and more colorful.
 * Colorful flower patches (real cupped heads, not box blooms) across the Field. Grass stays
 * clumped at bases of signs/houses/trees/walls — these patches are flowers only, no open-ground grass.
 * A few rabbits hop near the east deer.
 * Run 210: much wider flower carpets; Far Tower landmark; three buried field caches.
 * Run 211: Far Tower moved to the middle of the Field; purple aura; clearer cache markers; thinner stems.
 * Run 212: castle-like Far Tower (no oval billboard); brown soil cache mounds;
 * glowing mushrooms and moss at the base (Payton: mysterious, magical).
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { FLOWER_BED, FLOWER_KINDS, wildflowerPlantGeo, type FlowerKind } from "./wildflowers";
import { heightAt, pathU, VX, VZ, KEEP_Z, inCastleField, treeSolids } from "./field";
import { waterU } from "./lush/waterRuns";
import { live } from "./live";
import { hopBoingSfx } from "../audio";
import { chaseStep, makeChase } from "./animalCalm";
import { lamb } from "./mats";
import { Instanced, seeded, type Inst } from "./hushWood";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { payOnce, secretFound } from "./discovery";
import { useGame } from "../store";
import { sampleH } from "./lush/grid";
import { hideoutFootprint } from "./pipHideout";
import { treeTop, LushTree } from "./lush/trees";


function canPlant(x: number, z: number) {
  if (Math.hypot(x, z + 8) > 200) return false;
  if (inCastleField(x, z, 14) || Math.hypot(x, z - KEEP_Z) < 58) return false;
  if (Math.hypot(x - VX, z - VZ) < 52) return false;
  if (pathU(x, z) > 0.18) return false;
  if (waterU(x, z, 3) > 0) return false;
  if (Math.hypot(x - FAR_TOWER.x, z - FAR_TOWER.z) < 22) return false;
  // Run 222: Pip's hideout floor must stay clear of meadow flowers.
  if (hideoutFootprint(x, z)) return false;
  return true;
}

/** Run 319 TOWER_CLEARING (Payton): the Far Tower stands far out in the West woods in a mossy clearing (was mid-Field at -40,-24, then -168,-8). Story landmark only; architecture unchanged. */
export const FAR_TOWER = { x: -188, z: -12 };

/** Run 210: wide carpets, not tiny clumps. */
const CARPET_SEEDS: [number, number][] = [
  [48, -40], [78, -28], [100, 8], [130, -20], [88, 40], [40, 20],
  [-48, -40], [-86, -24], [-110, -50], [-70, 10], [20, -40], [-20, -20],
  [60, -160], [-40, -170], [24, -200], [150, 20], [110, 60], [-90, -140],
  [70, 8], [120, -50], [40, -80], [-40, -70], [-120, -20], [20, 30],
  [160, -40], [-60, -120], [90, -140], [-20, 40], [10, -50], [135, 40],
  [-130, -80], [50, -10], [160, 50], [-100, 20], [80, -80], [-20, -150],
];

function useFlowerLists() {
  return useMemo(() => {
    const rnd = seeded(303);
    const lists: Record<FlowerKind, [Inst[], Inst[]]> = {
      daisy: [[], []],
      buttercup: [[], []],
      pink: [[], []],
      purple: [[], []],
      forget: [[], []],
    };
    const centers: { x: number; z: number }[] = [];
    const gapOk = (x: number, z: number, gap: number) =>
      centers.every((c) => Math.hypot(c.x - x, c.z - z) >= gap);
    const tryCenter = (x: number, z: number, gap: number) => {
      if (!canPlant(x, z) || !gapOk(x, z, gap)) return false;
      centers.push({ x, z });
      return true;
    };
    // Prefer the old carpet seeds as clump neighbourhoods, then fill more.
    for (const [cx, cz] of CARPET_SEEDS) {
      for (let k = 0; k < 4; k++) {
        tryCenter(cx + (rnd() - 0.5) * 14, cz + (rnd() - 0.5) * 14, 3.6);
      }
    }
    for (let k = 0; k < 2000 && centers.length < 140; k++) {
      tryCenter(-160 + rnd() * 340, -210 + rnd() * 340, 4.2);
    }
    const kindAt = (i: number): FlowerKind => FLOWER_KINDS[Math.floor(rnd() * FLOWER_KINDS.length)!]!;
    const pushPlant = (kind: FlowerKind, x: number, z: number) => {
      if (!canPlant(x, z)) return;
      const y = heightAt(x, z);
      const daisy = kind === "daisy";
      const forget = kind === "forget";
      const s = (forget ? 0.85 : daisy ? 1.05 : 0.95) + rnd() * (forget ? 0.2 : 0.35);
      const v = rnd() < 0.5 ? 0 : 1;
      lists[kind][v]!.push({
        x,
        y,
        z,
        sx: s * (0.92 + rnd() * 0.12),
        sy: s,
        sz: s * (0.92 + rnd() * 0.12),
        ry: rnd() * Math.PI * 2,
        rx: (rnd() - 0.5) * 0.38,
        rz: (rnd() - 0.5) * 0.32,
      });
    };
    for (let i = 0; i < centers.length; i++) {
      const c = centers[i]!;
      const kind = kindAt(i);
      const n = 4 + Math.floor(rnd() * 6);
      const rad = 0.4 + rnd() * 0.75;
      for (let j = 0; j < n; j++) {
        const a = rnd() * Math.PI * 2;
        // Tight heart with a few looser plants — a clump, not a filled disc.
        const r = (rnd() < 0.7 ? 0.55 : 1) * rad * Math.sqrt(rnd());
        pushPlant(kind, c.x + Math.cos(a) * r, c.z + Math.sin(a) * r);
      }
    }
    return lists;
  }, []);
}

function flowerBedOn() {
  return typeof window !== "undefined" && /(?:^|[?&])flowerbed=1(?:&|$)/.test(window.location.search);
}

function FlowerShotBed() {
  const on = flowerBedOn();
  const lay = useMemo(() => {
    if (!on) return null;
    const y = heightAt(FLOWER_BED.x, FLOWER_BED.z);
    const lists: Record<FlowerKind, Inst[]> = { daisy: [], buttercup: [], pink: [], purple: [], forget: [] };
    FLOWER_KINDS.forEach((kind, i) => {
      const x = FLOWER_BED.x + i * FLOWER_BED.spacing;
      const z = FLOWER_BED.z;
      lists[kind].push({ x, y, z, sx: 1.15, sy: 1.15, sz: 1.15, ry: 0.35, rx: -0.12, rz: 0.04 });
      lists[kind].push({
        x: x + 0.16,
        y,
        z: z + 0.22,
        sx: 0.95,
        sy: 1.0,
        sz: 0.95,
        ry: 1.4,
        rx: 0.18,
        rz: -0.1,
      });
    });
    return { y, lists };
  }, [on]);
  if (!on || !lay) return null;
  return (
    <group name="flowerShotBed">
      {FLOWER_KINDS.map((kind) => (
        <Instanced
          key={kind}
          name={`flowerbed-${kind}`}
          geo={wildflowerPlantGeo(kind, 0)}
              rainPlants
          list={lay.lists[kind]}
          color="#ffffff"
          vertexColors
          doubleSide
          receive={false}
          fill={0.3}
        />
      ))}
    </group>
  );
}

export function FieldFlowers() {
  const lay = useFlowerLists();
  return (
    <group name="fieldFlowers">
      {FLOWER_KINDS.map((kind) => (
        <group key={kind}>
          <Instanced
            name={`wildflower-${kind}-0`}
            geo={wildflowerPlantGeo(kind, 0)}
              rainPlants
            list={lay[kind][0]!}
            color="#ffffff"
            vertexColors
            doubleSide
            receive={false}
            fill={0.3}
          />
          <Instanced
            name={`wildflower-${kind}-1`}
            geo={wildflowerPlantGeo(kind, 1)}
              rainPlants
            list={lay[kind][1]!}
            color="#ffffff"
            vertexColors
            doubleSide
            receive={false}
            fill={0.3}
          />
        </group>
      ))}
      <FlowerShotBed />
    </group>
  );
}

const RABBIT_HOMES: { x: number; z: number }[] = [
  { x: 104, z: 6 },
  { x: 118, z: -26 },
  { x: 96, z: -18 },
  // Run 318 WOODS_FAUNA (Payton): rabbits in the pond woods and the West woods too.
  { x: -112, z: -140 },
  { x: -96, z: -162 },
  { x: -126, z: -150 },
  { x: -182, z: 4 },
  { x: -158, z: 18 },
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
      if (Math.random() < 0.3) { // NUM-111: rabbits hop more often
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
        s.phase += dt * (s.mode === "flee" ? 16 : 13); // NUM-111: quicker hops
        // NUM-111: a soft boing each time a nearby rabbit lands a hop
        const hopN = Math.floor(s.phase / Math.PI);
        if (hopN !== ((s as { hopN?: number }).hopN ?? hopN)) hopBoingSfx(s.x, s.z, live.x, live.z, 0.1, 1.35);
        (s as { hopN?: number }).hopN = hopN;
      }
    }
    const hop = s.mode === "hop" || s.mode === "flee" ? Math.max(0, Math.sin(s.phase)) : 0;
    s.lift += (hop * (s.mode === "flee" ? 0.48 : 0.34) - s.lift) * Math.min(1, dt * 20); // NUM-111: rabbits hop higher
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


/** The Far Tower: Pip's last landmark, hidden in a mossy West-woods clearing. Story goal only; no boss fight here. */
const STONE = "#6a6874";
const STONE_DK = "#54525c";
const TRIM = "#8a54b8";
const ROCK = "#5c564c";
const MORTAR = "#2c2a32";

function tinted(g: THREE.BufferGeometry, hex: string) {
  const c = new THREE.Color(hex);
  const mortar = new THREE.Color(MORTAR);
  const edge = new THREE.Color("#b0abb8");
  const ni = g.toNonIndexed();
  g.dispose();
  ni.computeVertexNormals();
  const pos = ni.getAttribute("position") as THREE.BufferAttribute;
  const nor = ni.getAttribute("normal") as THREE.BufferAttribute;
  const count = pos.count;
  const col = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const y = pos.getY(i);
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const course = ((y % 0.9) + 0.9) % 0.9;
    const ang = Math.atan2(z, x);
    const seamW = (Math.PI * 2) / 8;
    const seam = ((ang + Math.PI * 8) % seamW) / seamW;
    const inMortar = hex !== TRIM && (course < 0.14 || course > 0.86 || seam < 0.08 || seam > 0.92);
    const block = Math.floor(y / 0.9) * 13 + Math.floor((ang + 4) * 3.4);
    const mottled = 0.9 + ((block * 17) % 11) * 0.018 + ((i * 13) % 7) * 0.008;
    const nx = nor.getX(i);
    const nz = nor.getZ(i);
    const rim = Math.max(0, Math.hypot(nx, nz) - 0.28) * 0.72;
    const base = inMortar ? mortar : c;
    const r = base.r * mottled + edge.r * rim * (inMortar ? 0.15 : 1);
    const gch = base.g * mottled + edge.g * rim * (inMortar ? 0.15 : 1);
    const b = base.b * mottled + edge.b * rim * (inMortar ? 0.15 : 1);
    col[i * 3] = r;
    col[i * 3 + 1] = gch;
    col[i * 3 + 2] = b;
  }
  ni.setAttribute("color", new THREE.BufferAttribute(col, 3));
  return ni;
}

function farTowerGeo() {
  const parts: THREE.BufferGeometry[] = [];
  const add = (g: THREE.BufferGeometry, hex: string) => parts.push(tinted(g, hex));
  // Wider, stepped keep — a spooky castle, not a skinny spike. ~52 m to the perch.
  add(new THREE.CylinderGeometry(7.6, 8.6, 4.2, 18, 8).translate(0, 2.1, 0), STONE_DK);
  add(new THREE.CylinderGeometry(5.6, 6.6, 14, 18, 22).translate(0, 11.2, 0), STONE);
  add(new THREE.CylinderGeometry(4.4, 5.4, 16, 18, 24).translate(0, 26.2, 0), STONE);
  add(new THREE.CylinderGeometry(3.8, 4.5, 10, 18, 16).translate(0, 39.2, 0), STONE);
  // Story rings / purple trim.
  add(new THREE.CylinderGeometry(6.85, 6.9, 0.7, 12).translate(0, 4.3, 0), TRIM);
  add(new THREE.CylinderGeometry(5.55, 5.6, 0.55, 12).translate(0, 18.3, 0), TRIM);
  add(new THREE.CylinderGeometry(4.55, 4.6, 0.5, 12).translate(0, 34.3, 0), TRIM);
  add(new THREE.CylinderGeometry(4.7, 4.8, 0.7, 12).translate(0, 44.4, 0), TRIM);
  // Crown platform and a flat perch for the dragon later.
  add(new THREE.CylinderGeometry(5.4, 5.0, 1.6, 16, 3).translate(0, 45.6, 0), STONE_DK);
  add(new THREE.CylinderGeometry(2.6, 3.0, 0.7, 10).translate(0, 46.7, 0), TRIM);
  // Jagged merlons around the crown.
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.1;
    const merlon = new THREE.CylinderGeometry(0.32, 0.7, 2.6, 6).translate(0, 47.6, 0);
    merlon.translate(Math.cos(a) * 4.6, 0, Math.sin(a) * 4.6);
    add(merlon, i % 2 ? TRIM : STONE_DK);
  }
  // Buttresses, wide at the foot, leaning slightly in.
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.2;
    const foot = new THREE.CylinderGeometry(0.55, 1.15, 8.5, 6).translate(0, 4.2, 0);
    foot.rotateZ(0.12);
    foot.translate(Math.cos(a) * 6.9, 0, Math.sin(a) * 6.9);
    add(foot, STONE_DK);
    const rise = new THREE.CylinderGeometry(0.32, 0.55, 10, 6).translate(0, 12.5, 0);
    rise.translate(Math.cos(a) * 6.1, 0, Math.sin(a) * 6.1);
    add(rise, STONE);
  }
  // Two shallow balconies (slabs + posts, no boxes).
  for (const [ang, y, rad] of [[0.4, 19.2, 6.2], [3.5, 35.2, 5.15]] as [number, number, number][]) {
    const slab = new THREE.CylinderGeometry(1.35, 1.45, 0.32, 8).translate(0, y, 0);
    slab.translate(Math.cos(ang) * rad, 0, Math.sin(ang) * rad);
    add(slab, STONE_DK);
    for (const o of [-0.55, 0, 0.55]) {
      const post = new THREE.CylinderGeometry(0.07, 0.08, 1.05, 5).translate(0, y + 0.6, 0);
      const px = Math.cos(ang) * (rad + 0.7) + Math.cos(ang + Math.PI / 2) * o;
      const pz = Math.sin(ang) * (rad + 0.7) + Math.sin(ang + Math.PI / 2) * o;
      post.translate(px, 0, pz);
      add(post, TRIM);
    }
  }
  // Broken rocks around the foot.
  const rnd = seeded(212);
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + rnd() * 0.3;
    const r = 8.6 + rnd() * 2.4;
    const s = 0.55 + rnd() * 0.7;
    const rock = new THREE.IcosahedronGeometry(s, 0);
    rock.rotateY(rnd() * 6);
    rock.rotateX(rnd() * 1.2);
    rock.translate(Math.cos(a) * r, s * 0.35, Math.sin(a) * r);
    add(rock, i % 2 ? ROCK : STONE_DK);
  }
  const g = mergeGeometries(parts)!;
  g.computeVertexNormals();
  parts.forEach((p) => p.dispose());
  return g;
}

function farTowerWindows() {
  const slits: THREE.BufferGeometry[] = [];
  const halos: THREE.BufferGeometry[] = [];
  // Face the village / mid-Field approach (south and east) so the glow reads from a walk-up.
  const slots: [number, number, number][] = [
    [-1.15, 12.2, 6.25], [-0.45, 13.0, 6.25], [0.25, 12.5, 6.25],
    [-1.35, 24.4, 5.15], [-0.55, 25.2, 5.15], [0.2, 24.7, 5.15],
    [-1.05, 37.2, 4.25], [-0.25, 38.0, 4.25],
    [3.9, 13.0, 6.25], [4.6, 25.0, 5.15],
  ];
  for (const [a, y, rad] of slots) {
    const slit = new THREE.CylinderGeometry(0.16, 0.2, 2.35, 8);
    slit.scale(1, 1, 0.5);
    slit.translate(Math.cos(a) * (rad + 0.12), y, Math.sin(a) * (rad + 0.12));
    slits.push(slit.toNonIndexed());
    slit.dispose();
    const halo = new THREE.CylinderGeometry(0.28, 0.34, 2.7, 8);
    halo.scale(1, 1, 0.55);
    halo.translate(Math.cos(a) * (rad + 0.22), y, Math.sin(a) * (rad + 0.22));
    halos.push(halo.toNonIndexed());
    halo.dispose();
  }
  const slitG = mergeGeometries(slits)!;
  const haloG = mergeGeometries(halos)!;
  slits.forEach((p) => p.dispose());
  halos.forEach((p) => p.dispose());
  return { slit: slitG, halo: haloG };
}

const WISP_N = 28;

function TowerWisps() {
  const ref = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const seeds = useMemo(
    () =>
      Array.from({ length: WISP_N }, (_, i) => ({
        a: (i / WISP_N) * Math.PI * 2,
        r: 3.2 + (i % 5) * 0.65,
        y: 44 + (i % 7) * 1.45,
        s: 0.16 + (i % 3) * 0.05,
        w: 0.22 + (i % 4) * 0.07,
      })),
    [],
  );
  useFrame(({ clock }) => {
    const m = ref.current;
    if (!m) return;
    const t = clock.elapsedTime;
    for (let i = 0; i < seeds.length; i++) {
      const s = seeds[i]!;
      const a = s.a + t * s.w;
      dummy.position.set(Math.cos(a) * s.r, s.y + Math.sin(t * 0.65 + i) * 0.7, Math.sin(a) * s.r);
      dummy.scale.set(s.s * 0.7, s.s * 2.2, s.s * 0.7);
      dummy.rotation.set(0.3, a, 0.5);
      dummy.updateMatrix();
      m.setMatrixAt(i, dummy.matrix);
    }
    m.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, WISP_N]} frustumCulled={false}>
      <octahedronGeometry args={[1, 0]} />
      <meshBasicMaterial color="#7a48c8" transparent opacity={0.32} depthWrite={false} toneMapped={false} blending={THREE.AdditiveBlending} />
    </instancedMesh>
  );
}

function towerBaseLife() {
  const solid: THREE.BufferGeometry[] = [];
  const glow: THREE.BufferGeometry[] = [];
  const rnd = seeded(214);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + rnd() * 0.35;
    const r = 7.3 + rnd() * 2.6;
    const moss = new THREE.IcosahedronGeometry(0.5 + rnd() * 0.32, 0);
    moss.scale(1.5, 0.16 + rnd() * 0.06, 1.15);
    moss.rotateY(rnd() * 6);
    moss.translate(Math.cos(a) * r, 0.07, Math.sin(a) * r);
    solid.push(tinted(moss, i % 2 ? "#3a6a44" : "#2a5238"));
    const gMoss = new THREE.IcosahedronGeometry(0.42 + rnd() * 0.2, 0);
    gMoss.scale(1.35, 0.12, 1.05);
    gMoss.translate(Math.cos(a) * r, 0.09, Math.sin(a) * r);
    glow.push(gMoss.toNonIndexed());
    gMoss.dispose();
  }
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + 0.4 + rnd() * 0.45;
    const r = 8.15 + rnd() * 2.1;
    const h = 0.28 + rnd() * 0.2;
    const stem = new THREE.CylinderGeometry(0.035, 0.05, h, 6);
    stem.translate(Math.cos(a) * r, h * 0.5, Math.sin(a) * r);
    solid.push(tinted(stem, "#d4c4a4"));
    const cap = new THREE.IcosahedronGeometry(0.22 + rnd() * 0.1, 0);
    cap.scale(1.25, 0.45, 1.25);
    cap.translate(Math.cos(a) * r, h + 0.08, Math.sin(a) * r);
    const capGlow = cap.clone();
    solid.push(tinted(cap, i % 3 === 0 ? "#5a3a80" : i % 3 === 1 ? "#3a6a58" : "#4a4870"));
    glow.push(capGlow.toNonIndexed());
    capGlow.dispose();
  }
  const s = mergeGeometries(solid)!;
  const g = mergeGeometries(glow)!;
  s.computeVertexNormals();
  solid.forEach((p) => p.dispose());
  glow.forEach((p) => p.dispose());
  return { solid: s, glow: g };
}

function TowerBaseLife() {
  const geos = useMemo(towerBaseLife, []);
  const glow = useRef<THREE.Mesh>(null);
  useEffect(() => () => {
    geos.solid.dispose();
    geos.glow.dispose();
  }, [geos]);
  useFrame(({ clock }) => {
    const m = glow.current;
    if (m) (m.material as THREE.MeshBasicMaterial).opacity = 0.28 + Math.sin(clock.elapsedTime * 1.1) * 0.1;
  });
  return (
    <group>
      <mesh geometry={geos.solid} receiveShadow>
        <meshLambertMaterial vertexColors />
      </mesh>
      <mesh ref={glow} geometry={geos.glow}>
        <meshBasicMaterial color="#6a48b0" transparent opacity={0.3} depthWrite={false} toneMapped={false} />
      </mesh>
    </group>
  );
}

export function FarTower() {
  const geo = useMemo(farTowerGeo, []);
  const windows = useMemo(farTowerWindows, []);
  const ring = useRef<THREE.Mesh>(null);
  const y = heightAt(FAR_TOWER.x, FAR_TOWER.z) - 0.12;
  useEffect(() => {
    treeSolids.set("farTower", [{ x: FAR_TOWER.x, z: FAR_TOWER.z, r: 9.8 }]);
    return () => {
      treeSolids.delete("farTower");
      geo.dispose();
      windows.slit.dispose();
      windows.halo.dispose();
    };
  }, [geo, windows]);
  const near = useRef(false);
  useFrame(({ clock }) => {
    const m = ring.current;
    if (m) {
      const u = 0.16 + Math.sin(clock.elapsedTime * 0.55) * 0.05;
      (m.material as THREE.MeshBasicMaterial).opacity = u;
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
        <meshLambertMaterial vertexColors />
      </mesh>
      <mesh geometry={windows.halo}>
        <meshBasicMaterial color="#b078f0" transparent opacity={0.4} depthWrite={false} toneMapped={false} blending={THREE.AdditiveBlending} />
      </mesh>
      <mesh geometry={windows.slit}>
        <meshBasicMaterial color="#d8b4ff" transparent opacity={0.92} depthWrite={false} toneMapped={false} />
      </mesh>
      {/* Soft ground glow ring — not a hard oval. */}
      <mesh ref={ring} position={[0, 0.2, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <torusGeometry args={[8.4, 1.15, 8, 24]} />
        <meshBasicMaterial color="#5a28a8" transparent opacity={0.18} depthWrite={false} toneMapped={false} />
      </mesh>
      <TowerWisps />
      <TowerBaseLife />
      <FarTowerShroud />
    </group>
  );
}

/** Run 553 NUM-90: Moody dark mist/cloud veil and dark-magic seal around FarTower until the story unlocks it. */
function FarTowerShroud() {
  const cleared = useGame((s) => s.worldsCleared);
  const gemsPlaced = useGame((s) => s.gemsPlaced);
  const unlocked = cleared.includes("keep") || cleared.includes("tower") || Object.values(gemsPlaced ?? {}).filter(Boolean).length >= 3;
  const veil = useRef<THREE.Group>(null);
  const seal = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (veil.current) veil.current.rotation.y = t * 0.09;
    if (seal.current) {
      seal.current.rotation.z = -t * 0.35;
      const s = 1 + Math.sin(t * 1.8) * 0.04;
      seal.current.scale.set(s, s, 1);
    }
  });
  if (unlocked) return null;
  return (
    <group name="farTowerShroud">
      <group ref={veil}>
        {[
          { y: 7, r: 11.5, op: 0.34, c: "#1c1528" },
          { y: 15, r: 10.2, op: 0.38, c: "#231a34" },
          { y: 23, r: 9.0, op: 0.42, c: "#1a1326" },
          { y: 31, r: 8.2, op: 0.44, c: "#281c3e" },
        ].map((band, i) => (
          <mesh key={i} position={[0, band.y, 0]} rotation={[Math.PI / 2, 0, i * 0.7]}>
            <torusGeometry args={[band.r, 3.2, 8, 22]} />
            <meshBasicMaterial color={band.c} transparent opacity={band.op} depthWrite={false} />
          </mesh>
        ))}
      </group>
      <mesh ref={seal} position={[0, 1.3, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[8.8, 10.4, 28]} />
        <meshBasicMaterial color="#6a2ec8" transparent opacity={0.42} side={THREE.DoubleSide} depthWrite={false} toneMapped={false} />
      </mesh>
    </group>
  );
}

const CACHES: { id: string; x: number; z: number; coins: number; found: string }[] = [
  { id: "field-cache-east", x: 142, z: -38, coins: 15, found: "You brush the dirt off a buried chest. Fifteen glimmers, still shiny." },
  { id: "field-cache-west", x: -128, z: -36, coins: 12, found: "A little chest under the sod. Twelve glimmers. Someone meant to come back." },
  { id: "field-cache-south", x: 28, z: -188, coins: 20, found: "You dig up a hidden chest. Twenty glimmers, and a note with a tiny tower drawn on it." },
];

function FieldCache({ c }: { c: (typeof CACHES)[number] }) {
  const taken0 = (useGame.getState().openedChests ?? []).includes(`pay:${c.id}`);
  const [taken, setTaken] = useState(taken0);
  const glint = useRef<THREE.Group>(null);
  const y = heightAt(c.x, c.z);
  useFrame(({ clock }) => {
    if (glint.current) {
      glint.current.visible = !taken;
      const s = 0.85 + Math.sin(clock.elapsedTime * 2.8) * 0.25;
      glint.current.scale.setScalar(s);
      glint.current.rotation.y = clock.elapsedTime * 1.4;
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
      {/* Brown loose soil with a lighter rim and a few pebbles. Not a black blob. */}
      <mesh position={[0, 0.2, 0]} scale={[1.32, 0.52, 1.22]} receiveShadow>
        <icosahedronGeometry args={[0.7, 0]} />
        {lamb("#a06a3c", { kind: "dirt" })}
      </mesh>
      <mesh position={[0, 0.08, 0]} scale={[1.7, 0.22, 1.55]} receiveShadow>
        <icosahedronGeometry args={[0.7, 0]} />
        {lamb("#c4a070", { kind: "dirt" })}
      </mesh>
      {([
        [0.62, 0.08, 0.28, 0.14, "#8a7a62"],
        [-0.55, 0.07, 0.4, 0.12, "#6e6250"],
        [0.2, 0.06, -0.62, 0.13, "#9a8a70"],
        [-0.35, 0.07, -0.38, 0.1, "#7a6a52"],
      ] as [number, number, number, number, string][]).map(([x, y, z, s, c], i) => (
        <mesh key={i} position={[x, y, z]} scale={s} rotation={[0.3 * i, 0.7 * i, 0.2]}>
          <icosahedronGeometry args={[1, 0]} />
          {lamb(c, { kind: "stone" })}
        </mesh>
      ))}
      {taken ? (
        <mesh position={[0.5, 0.1, 0.18]} rotation={[0.4, 0.8, 0.2]} scale={[0.55, 0.12, 0.42]}>
          <cylinderGeometry args={[0.35, 0.4, 0.16, 8]} />
          {lamb("#6a4a24", { kind: "wood" })}
        </mesh>
      ) : (
        <>
          <mesh position={[0, 0.38, 0]} rotation={[0.12, 0.3, 0]}>
            <cylinderGeometry args={[0.3, 0.36, 0.16, 8]} />
            {lamb("#6a4a24", { kind: "wood" })}
          </mesh>
          {/* Lean stick marker + a little cloth scrap. */}
          <mesh position={[0.22, 0.72, 0.06]} rotation={[0.18, 0.1, 0.22]}>
            <cylinderGeometry args={[0.028, 0.036, 0.95, 6]} />
            {lamb("#5a3a1c", { kind: "wood" })}
          </mesh>
          <mesh position={[0.34, 0.95, 0.12]} rotation={[0.2, 0.4, 1.1]} scale={[0.7, 0.08, 0.35]}>
            <cylinderGeometry args={[0.16, 0.2, 0.08, 8]} />
            {lamb("#c42a22", { kind: "cloth" })}
          </mesh>
        </>
      )}
      <group ref={glint} position={[0, 0.85, 0]} visible={!taken}>
        <mesh>
          <octahedronGeometry args={[0.13, 0]} />
          <meshBasicMaterial color="#ffe9a0" transparent opacity={0.9} depthWrite={false} toneMapped={false} />
        </mesh>
        <mesh position={[0.16, 0.1, -0.08]} scale={0.55}>
          <octahedronGeometry args={[0.13, 0]} />
          <meshBasicMaterial color="#fff6c8" transparent opacity={0.75} depthWrite={false} toneMapped={false} />
        </mesh>
      </group>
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

/**
 * Run 318 ANCIENT_TREES (Payton 2026-11-26): vast old trees in the pond woods and the West woods. The lush "tall" and
 * "oak" shapes at 3.6-4.6x, so the trunk is a solid pillar (r ~1.6-2) and the crown starts high enough to ride a horse
 * (or the Big Daddy bike) right under the boughs. Tree-ring placement keeps the old field paths clear.
 */
const ANCIENT: { x: number; z: number; s: number; kind: "tall" | "oak"; v: number }[] = [
  { x: -200, z: -34, s: 4.4, kind: "tall", v: 0 },
  { x: -204, z: 14, s: 3.9, kind: "oak", v: 1 },
  { x: -188, z: 44, s: 4.6, kind: "tall", v: 1 },
  { x: -138, z: -38, s: 4.0, kind: "oak", v: 2 },
  { x: -132, z: 18, s: 4.4, kind: "tall", v: 2 },
  { x: -172, z: -48, s: 3.8, kind: "oak", v: 3 },
  { x: -156, z: 38, s: 4.2, kind: "tall", v: 0 },
  { x: -122, z: -128, s: 4.2, kind: "oak", v: 0 },
  { x: -138, z: -162, s: 4.6, kind: "tall", v: 1 },
  { x: -92, z: -172, s: 4.0, kind: "oak", v: 4 },
];
export function AncientTrees() {
  const spots = useMemo(() => ANCIENT.map((t) => ({ ...t, y: heightAt(t.x, t.z) })), []);
  useEffect(() => {
    treeSolids.set("ancientTrees", spots.map((t) => ({ x: t.x, z: t.z, r: (t.kind === "tall" ? 0.44 : 0.4) * t.s * 1.05, h: treeTop(t.kind, t.v) * t.s - 0.1 }))); // NUM-89: real height for the climb
    return () => void treeSolids.delete("ancientTrees");
  }, [spots]);
  return (
    <group name="ancientTrees">
      {spots.map((t, i) => (
        <LushTree key={i} solid={false} kind={t.kind} variant={t.v} scale={t.s} position={[t.x, t.y - 0.1, t.z]} rotation={[0, i * 1.9, 0]} />
      ))}
    </group>
  );
}
