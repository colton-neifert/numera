// Run 156 DEEPWOOD (Payton: OoT-style areas, small and walled in by tall trees, joined only by loading zones, no
// invisible walls): two glades past the home wood's south log. Every edge is a visible wall of trunks and boulders
// the hero actually bumps into; the only ways on are hollow logs that fade to black.
//   Mossy Hollow: heart mushrooms (touch one when hurt for a heart; when full it goes in the backpack), ferns, a fallen tree, sun shafts.
//   Owl Glade: a still pool ringed with stones, a stone owl, and an old stump chest.
import { payOnce } from "./discovery";
import { rockGeo } from "./rockMat";
import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { sfx } from "../audio";
import { useGame } from "../store";
import { live } from "./live";
import { offerPickup } from "../groundPickup";
import { beginRealm, onSurface } from "./realms";
import { ISLAND_ON } from "./island/islandShape";
import { sparkAt } from "./fx";
import { sparkSpots } from "./sparkSpotsRegistry";
import { DEEP_FLOOR, GLADES, inDeepZone } from "./deepShape";
import { heightAt } from "./field";
import { collideRootArch, RootArch, stepRootArch, stepRootsCine } from "./rootArch";
import { DEEP_A, DEEP_IN, FOREST, HollowLog, LOG_R, Trees, hash, shaftTexture, type Tree } from "./forestPocket";

type Glade = (typeof GLADES)[number];
/** Logs: [glade index, angle (0 = +z/north), goes to]. */
type LogDef = { g: number; a: number; to: "home" | number; ghost?: boolean };
const HOME_LOGS: LogDef[] = [
  { g: 0, a: Math.PI, to: "home" },
  { g: 0, a: 0, to: 1 },
  { g: 1, a: Math.PI, to: 0 },
];
// Island: the north gap of Mossy Hollow faces The Hollow cut; Owl Glade sits further south.
const ISLE_LOGS: LogDef[] = [
  // Ghost: keeps the north tree-gap open for the walk-in, but no log blocks the path from the cut.
  { g: 0, a: 0, to: "home", ghost: true },
  { g: 0, a: Math.PI, to: 1 },
  { g: 1, a: 0, to: 0 },
];
const LOGS: LogDef[] = ISLAND_ON ? ISLE_LOGS : HOME_LOGS;
const ldir = (a: number) => ({ x: Math.sin(a), z: Math.cos(a) });
const mouth = (l: LogDef) => {
  const g = GLADES[l.g]!;
  const d = ldir(l.a);
  return { x: g.x + d.x * (g.r - 3), z: g.z + d.z * (g.r - 3) };
};
const angDist = (a: number, b: number) => {
  let d = a - b;
  d -= Math.round(d / (Math.PI * 2)) * Math.PI * 2;
  return Math.abs(d);
};
const gapAt = (gi: number, a: number, w: number) => LOGS.some((l) => l.g === gi && angDist(a, l.a) < w);

function ringTrees(gi: number): Tree[] {
  const g = GLADES[gi]!;
  const out: Tree[] = [];
  const n = Math.round(g.r * 2.5);
  for (let row = 0; row < 3; row++) {
    for (let i = 0; i < n; i++) {
      const a = ((i + row * 0.5) / n) * Math.PI * 2;
      if (row === 0 && gapAt(gi, a, 0.2)) continue;
      // Leave a tree-gap on Mossy Hollow's east wall so the root mouth stays visible.
      if (gi === 0 && angDist(a, Math.PI / 2) < 0.32) continue;
      const rr = g.r + 1.4 + row * 2.3 + (hash(i + row * 91 + gi * 7) - 0.5) * 1.1;
      out.push({ x: g.x + Math.sin(a) * rr, z: g.z + Math.cos(a) * rr, h: 16 + hash(i * 3 + row + gi) * 8, r: 1.5 + hash(i * 7 + row) * 0.7, tone: hash(i * 11 + row) });
    }
  }
  return out;
}
function innerTrees(gi: number, n: number, avoid: { x: number; z: number; r: number }[]): Tree[] {
  const g = GLADES[gi]!;
  const out: Tree[] = [];
  for (let i = 0; out.length < n && i < 300; i++) {
    const a = hash(i * 5.3 + gi * 17) * Math.PI * 2;
    const rr = 4 + hash(i * 9.1 + gi) * (g.r - 7);
    const x = g.x + Math.sin(a) * rr;
    const z = g.z + Math.cos(a) * rr;
    if (gapAt(gi, a, 0.45)) continue;
    if (gi === 0 && angDist(a, Math.PI / 2) < 0.6 && rr > 5) continue;
    if (avoid.some((p) => Math.hypot(x - p.x, z - p.z) < p.r)) continue;
    if (out.some((t) => Math.hypot(t.x - x, t.z - z) < 4.5)) continue;
    out.push({ x, z, h: 10 + hash(i) * 5, r: 1.1 + hash(i * 2) * 0.5, tone: hash(i * 3) });
  }
  return out;
}

const G0 = GLADES[0]!;
const G1 = GLADES[1]!;
// Run 286: pool and owl sit in the open middle of the glade (they used to hug the north tree-wall).
export const POOL = { x: G1.x - 0.4, z: G1.z - 1.1, r: 3.2 };
export const STUMP = { x: G1.x - 5.4, z: G1.z + 3.2 };
const OWL = { x: G1.x + 3.6, z: G1.z - 3.8 };
const FALLEN = { x: G0.x + 6.5, z: G0.z + 3, a: 0.7, len: 9 };
export const MUSHROOMS = [
  [-7, -3], [-9, 5], [5, -7], [9, -1], [-3, 9], [3, 11],
].map(([dx, dz]) => ({ x: G0.x + dx!, z: G0.z + dz! }));
const INNER = [
  innerTrees(0, 6, [...MUSHROOMS.map((m) => ({ ...m, r: 2.5 })), { x: FALLEN.x, z: FALLEN.z, r: 6 }, { x: G0.x, z: G0.z, r: 4 }]),
  innerTrees(1, 4, [{ ...POOL, r: 6 }, { ...STUMP, r: 3.5 }, { ...OWL, r: 3 }, { x: G1.x, z: G1.z, r: 3 }]),
];
const RINGS = [ringTrees(0), ringTrees(1)];

export const deepState = { eaten: 0, lastGlade: -1 };

// NUM-123 (Kal 2026-12-22): heart mushrooms twinkle a little now and then while they can be picked.
MUSHROOMS.forEach((m, i) =>
  sparkSpots.push({
    x: m.x,
    z: m.z,
    y: floorY(m.x, m.z) + 0.5,
    ready: () => onDeepwood() && gladeOf(live.x, live.z) === 0 && (deepState.eaten & (1 << i)) === 0,
  }),
);
const q = (k: string) => useGame.getState().quests?.[k] ?? 0;

function gladeOf(x: number, z: number) {
  let best = 0;
  let bd = Infinity;
  GLADES.forEach((g, i) => {
    const d = Math.hypot(x - g.x, z - g.z);
    if (d < bd) {
      bd = d;
      best = i;
    }
  });
  return best;
}


export function onDeepwood() {
  return live.realm === "deepwood" || (ISLAND_ON && onSurface() && inDeepZone(live.x, live.z));
}

function floorY(x: number, z: number) {
  return ISLAND_ON ? heightAt(x, z) : DEEP_FLOOR;
}

/** Island Plan Phase 3: name the glade when you walk in (the cut itself is still "The Hollow"). */
export function watchIsleDeep() {
  if (!ISLAND_ON || !onSurface() || live.realmWarp || live.roomWarp || live.house) return;
  let name = "";
  for (const g of GLADES) {
    if (Math.hypot(live.x - g.x, live.z - g.z) < g.r + 2) {
      name = g.name;
      break;
    }
  }
  if (!name) return;
  if (live.banner && live.banner !== name && live.banner !== "The Hollow") return;
  if (live.banner !== name) {
    live.banner = name;
    live.bannerMs = 1400;
  }
}

/** Hero region clamp: inside the glade's ring (the boulders and trunks are where he stops), off inner trunks, the
 * pool's stone rim, the stump and owl, and only the mouth lane of each log. */
export function collideDeep(nx: number, nz: number) {
  if (!onDeepwood()) return null;
  const gi = gladeOf(live.x, live.z);
  const g = GLADES[gi]!;
  let x = nx;
  let z = nz;
  const push = (cx: number, cz: number, r: number) => {
    const dx = x - cx;
    const dz = z - cz;
    const d = Math.hypot(dx, dz);
    if (d < r && d > 0.001) {
      x = cx + (dx / d) * r;
      z = cz + (dz / d) * r;
    }
  };
  const lim = g.r - 0.8;
  const d = Math.hypot(x - g.x, z - g.z);
  // Island Plan Phase 3: on the surface the woods are open; the old circle rail stays in the far realm.
  const rail = !(ISLAND_ON && live.realm !== "deepwood");
  if (rail && d > lim) {
    x = g.x + ((x - g.x) / d) * lim;
    z = g.z + ((z - g.z) / d) * lim;
  }
  if (ISLAND_ON && live.realm !== "deepwood") {
    for (const ring of RINGS) for (const t of ring ?? []) push(t.x, t.z, t.r * 0.55 + 0.35);
  }
  for (const t of INNER[gi]!) push(t.x, t.z, t.r * 0.55 + 0.35);
  if (gi === 1) {
    push(POOL.x, POOL.z, POOL.r + 0.5);
    push(STUMP.x, STUMP.z, 1.1);
    push(OWL.x, OWL.z, 1.15);
  } else {
    // The fallen tree: a capsule.
    const ux = Math.sin(FALLEN.a);
    const uz = Math.cos(FALLEN.a);
    const lx = x - FALLEN.x;
    const lz = z - FALLEN.z;
    const t = Math.max(-FALLEN.len / 2, Math.min(FALLEN.len / 2, lx * ux + lz * uz));
    push(FALLEN.x + ux * t, FALLEN.z + uz * t, 1.05);
  }
  // Brief 20 phase 11: Mossy Hollow root arch (shut wall / open mouth pillars).
  const ra = collideRootArch(x, z);
  if (ra) { x = ra.x; z = ra.z; }
  for (const l of LOGS) {
    if (l.g !== gi || l.ghost) continue;
    const dd = ldir(l.a);
    const lx = x - g.x;
    const lz = z - g.z;
    const along = lx * dd.x + lz * dd.z;
    const side = lx * dd.z - lz * dd.x;
    if (along > g.r - 2.8 && Math.abs(side) < LOG_R + 0.4 && Math.abs(side) > 1.0) {
      const ns = Math.sign(side) * (LOG_R + 0.4);
      x = g.x + dd.x * along + dd.z * ns;
      z = g.z + dd.z * along - dd.x * ns;
    }
  }
  return { x, z };
}

export function clampDeepCam(cam: THREE.Camera) {
  if (live.realm !== "deepwood") return;
  const g = GLADES[gladeOf(live.x, live.z)]!;
  const dx = cam.position.x - g.x;
  const dz = cam.position.z - g.z;
  const d = Math.hypot(dx, dz);
  const max = g.r - 1.2;
  if (d > max) {
    cam.position.x = g.x + (dx / d) * max;
    cam.position.z = g.z + (dz / d) * max;
  }
}

function say(text: string, ms = 2800) {
  live.banner = text;
  live.bannerMs = ms;
}

/** Logs, mushrooms, the chest. */
export function stepDeep(dt: number, talk: boolean) {
  live.nearDeepChest = false;
  // Brief 20 phase 11: roots-open cutscene can run even mid-frame.
  if (live.cine?.kind === "roots") {
    stepRootsCine(dt);
    return;
  }
  if (!onDeepwood() || live.realmWarp) {
    if (!onDeepwood()) deepState.lastGlade = -1;
    return;
  }
  stepRootArch(dt);
  const gi = gladeOf(live.x, live.z);
  if (gi !== deepState.lastGlade) {
    deepState.lastGlade = gi;
    if (gi === 0) deepState.eaten = 0; // the mushrooms grow back each time you come in
  }
  for (const l of LOGS) {
    if (l.g !== gi || l.ghost) continue;
    const m = mouth(l);
    if (Math.hypot(live.x - m.x, live.z - m.z) < 1.15) {
      // Island Plan Phase 3 (flag): already on the surface — walk through, no fade.
      if (ISLAND_ON) continue;
      sfx.creak();
      if (l.to === "home") {
        // Run 177 FIELD_HUB: if Mossy Hollow was entered from Numeria Field's south gap, that gap is the way back.
        // Run 177 FIELD_HUB: beginRealm surface redirect lands at the south hub cut when armed.
        const dd = { x: Math.sin(DEEP_A), z: Math.cos(DEEP_A) };
        beginRealm("surface", "", DEEP_IN.x - dd.x * 3, DEEP_IN.z - dd.z * 3, Math.atan2(dd.x, dd.z));
        void FOREST;
      } else {
        const tg: Glade = GLADES[l.to]!;
        const back = LOGS.find((b) => b.g === l.to && b.to === l.g)!;
        const bd = ldir(back.a);
        beginRealm("deepwood", tg.name, tg.x + bd.x * (tg.r - 6), tg.z + bd.z * (tg.r - 6), Math.atan2(bd.x, bd.z));
      }
      return;
    }
  }
  if (gi === 0) {
    MUSHROOMS.forEach((m, i) => {
      if (deepState.eaten & (1 << i)) return;
      if (Math.hypot(live.x - m.x, live.z - m.z) > 1.5) return;
      // NUM-80: press the action button to take it.
      offerPickup({
        key: "heartshroom-" + i,
        x: m.x,
        z: m.z,
        r: 1.5,
        verb: "Pick up",
        name: "Heart Mushroom",
        take: () => takeHeartShroom(m, i),
      });
    });
  } else {
    const near = Math.hypot(live.x - STUMP.x, live.z - STUMP.z) < 2.2;
    if (near && q("dw_chest") < 1) {
      live.nearDeepChest = true;
      if (talk) {
        const g = useGame.getState();
        g.setQuest("dw_chest", 1);
        payOnce("deepwood#1", 30);
        sfx.chest();
        sfx.coin();
        sparkAt(STUMP.x, floorY(STUMP.x, STUMP.z) + 1.2, STUMP.z, 10);
        say("You found 30 coins in the old stump chest!", 3200);
      }
    }
  }
}


function takeHeartShroom(m: { x: number; z: number }, i: number) {
  if (deepState.eaten & (1 << i)) return;
      const s = useGame.getState();
      const before = s.hp;
      s.healGrass();
      if (useGame.getState().hp > before) {
        deepState.eaten |= 1 << i;
        sfx.heal();
        say("Heart mushroom! +1 heart");
      } else {
        // Run 157 PANTRY: full hearts? It goes in the backpack for later instead.
        deepState.eaten |= 1 << i;
        useGame.getState().addMushroom();
        sfx.pick();
        say("Hearts are full, so the heart mushroom goes in your backpack.");
      }
}

function Ground() {
  return (
    <group>
      {GLADES.map((g) => (
        <group key={g.id}>
          <mesh position={[g.x, floorY(g.x, g.z) - 0.02, g.z]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
            <circleGeometry args={[g.r + 9, 40]} />
            <meshLambertMaterial color="#3e5228" />
          </mesh>
          {[...Array(26)].map((_, i) => {
            const a = hash(i * 3.7 + g.r) * Math.PI * 2;
            const rr = hash(i * 1.9 + g.r) * (g.r - 2);
            return (
              <mesh key={i} position={[g.x + Math.sin(a) * rr, floorY(g.x + Math.sin(a) * rr, g.z + Math.cos(a) * rr) + 0.005, g.z + Math.cos(a) * rr]} rotation={[-Math.PI / 2, 0, a]}>
                <circleGeometry args={[0.8 + hash(i) * 1.6, 9]} />
                <meshLambertMaterial color={hash(i * 5) > 0.5 ? "#4f6a2e" : "#33451f"} />
              </mesh>
            );
          })}
        </group>
      ))}
      {/* A worn dirt path between each glade's logs. */}
      <mesh position={[G0.x, floorY(G0.x, G0.z) + 0.01, G0.z]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[2.2, G0.r * 2 - 4]} />
        <meshLambertMaterial color="#5a4a30" />
      </mesh>
      <mesh position={[G1.x, floorY(G1.x, G1.z + 7.2) + 0.01, G1.z + 7.2]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[2.0, 8.4]} />
        <meshLambertMaterial color="#5a4a30" />
      </mesh>
    </group>
  );
}

function Boulders() {
  const ref = useRef<THREE.InstancedMesh>(null);
  const g = useMemo(() => rockGeo(1, 5), []);
  const list = useMemo(() => {
    const out: { x: number; z: number; s: number; i: number }[] = [];
    GLADES.forEach((gl, gi) => {
      const n = Math.round(gl.r * 2.3);
      for (let i = 0; i < n; i++) {
        const a = ((i + 0.25) / n) * Math.PI * 2;
        if (gapAt(gi, a, 0.2)) continue;
        const rr = gl.r + 1.8;
        out.push({ x: gl.x + Math.sin(a) * rr, z: gl.z + Math.cos(a) * rr, s: 1.5 + hash(i * 13 + gi) * 0.9, i });
      }
    });
    return out;
  }, []);
  useFrame(() => {
    if (!ref.current || ref.current.userData.done) return;
    const m = new THREE.Matrix4();
    list.forEach((b, k) => {
      m.compose(new THREE.Vector3(b.x, floorY(b.x, b.z) + b.s * 0.45, b.z), new THREE.Quaternion().setFromEuler(new THREE.Euler(hash(b.i) * 3, hash(b.i * 2) * 3, 0)), new THREE.Vector3(b.s * 1.4, b.s, b.s * 1.2));
      ref.current!.setMatrixAt(k, m);
    });
    ref.current.instanceMatrix.needsUpdate = true;
    ref.current.computeBoundingSphere();
    ref.current.userData.done = true;
  });
  return (
    <instancedMesh ref={ref} args={[g, undefined, list.length]} castShadow>
      <meshLambertMaterial color="#7c6243" flatShading />
    </instancedMesh>
  );
}

function Logs() {
  return (
    <group>
      {LOGS.filter((l) => !l.ghost).map((l, i) => {
        const g = GLADES[l.g]!;
        const d = ldir(l.a);
        return (
          <group key={i} position={[g.x + d.x * (g.r + 0.4), floorY(g.x + d.x * (g.r + 0.4), g.z + d.z * (g.r + 0.4)) + LOG_R * 0.7, g.z + d.z * (g.r + 0.4)]} rotation={[0, l.a, 0]}>
            <HollowLog len={6} />
          </group>
        );
      })}
    </group>
  );
}

function Ferns() {
  const spots = useMemo(() => {
    const out: { x: number; z: number; s: number; a: number }[] = [];
    GLADES.forEach((g, gi) => {
      for (let i = 0; i < 40; i++) {
        const a = hash(i * 2.3 + gi * 50) * Math.PI * 2;
        const rr = g.r - 1.5 - hash(i * 4.1 + gi) * 5;
        if (gapAt(gi, a, 0.3)) continue;
        // Keep the east root-mouth approach clear so the dark veil (and the walk-in) can be seen.
        if (gi === 0 && angDist(a, Math.PI / 2) < 0.7 && rr > 4) continue;
        out.push({ x: g.x + Math.sin(a) * rr, z: g.z + Math.cos(a) * rr, s: 0.6 + hash(i) * 0.6, a });
      }
    });
    return out;
  }, []);
  return (
    <group>
      {spots.map((f, i) => (
        <group key={i} position={[f.x, floorY(f.x, f.z), f.z]} rotation={[0, f.a, 0]} scale={f.s}>
          {[0, 1, 2, 3, 4].map((k) => (
            <mesh key={k} position={[Math.sin(k * 1.26) * 0.35, 0.35, Math.cos(k * 1.26) * 0.35]} rotation={[0.9 * Math.cos(k * 1.26), k * 1.26, -0.9 * Math.sin(k * 1.26) * 0]}>
              <coneGeometry args={[0.22, 1.0, 4]} />
              <meshLambertMaterial color={k % 2 ? "#4f8a3a" : "#3f7430"} flatShading />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  );
}

/** NUM-179: the heart mushrooms read as plain red balls in the grass. Now each is a clear toadstool: a tall cream
 * stem with a skirt ring, a wide domed red cap with a pale rim and cream spots, and a small heart mark on the front
 * of the cap. Pickup (touch) is unchanged. */
function Mushrooms() {
  const refs = useRef<(THREE.Group | null)[]>([]);
  useFrame(({ clock }) => {
    MUSHROOMS.forEach((_, i) => {
      const g = refs.current[i];
      if (!g) return;
      g.visible = !(deepState.eaten & (1 << i));
      g.scale.setScalar(1 + Math.sin(clock.elapsedTime * 2.4 + i) * 0.05);
    });
  });
  const spots: [number, number, number, number][] = [
    [0.0, 0.2, 0.3, 0.075],
    [0.2, 0.12, 0.2, 0.055],
    [-0.19, 0.13, 0.21, 0.06],
    [0.1, 0.1, -0.26, 0.06],
    [-0.12, 0.11, -0.25, 0.05],
    [0.27, 0.07, -0.05, 0.045],
    [-0.28, 0.06, -0.02, 0.05],
  ];
  return (
    <group>
      {MUSHROOMS.map((m, i) => (
        <group key={i} ref={(r) => { refs.current[i] = r; }} position={[m.x, floorY(m.x, m.z), m.z]} rotation={[0, i * 1.3, 0]}>
          {/* Stem: thick, slightly wider at the foot, rising well above the grass. */}
          <mesh position={[0, 0.3, 0]} castShadow>
            <cylinderGeometry args={[0.1, 0.16, 0.6, 9]} />
            <meshLambertMaterial color="#f4ead6" />
          </mesh>
          <mesh position={[0, 0.4, 0]}>
            <cylinderGeometry args={[0.17, 0.13, 0.06, 9]} />
            <meshLambertMaterial color="#e6d6b8" />
          </mesh>
          {/* Pale gills under the cap. */}
          <mesh position={[0, 0.585, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <circleGeometry args={[0.37, 18]} />
            <meshLambertMaterial color="#e8d2a8" side={THREE.DoubleSide} />
          </mesh>
          {/* Domed cap with a pale rim. */}
          <mesh position={[0, 0.58, 0]} scale={[1, 0.72, 1]} castShadow>
            <sphereGeometry args={[0.4, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2]} />
            <meshLambertMaterial color="#d8283e" emissive="#a01828" emissiveIntensity={0.25} />
          </mesh>
          <mesh position={[0, 0.585, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.385, 0.025, 6, 20]} />
            <meshLambertMaterial color="#f6e8cc" />
          </mesh>
          {spots.map(([x, y, z, r], k) => (
            <mesh key={k} position={[x, 0.58 + y, z]} scale={[1, 0.45, 1]}>
              <sphereGeometry args={[r, 8, 6]} />
              <meshLambertMaterial color="#fbeed6" />
            </mesh>
          ))}
          {/* A little heart on the front of the cap so it still reads as a heart mushroom. */}
          <group position={[0, 0.7, 0.31]} rotation={[-0.75, 0, 0]}>
            {[-1, 1].map((sd) => (
              <mesh key={sd} position={[sd * 0.04, 0.035, 0]}>
                <sphereGeometry args={[0.05, 8, 6]} />
                <meshBasicMaterial color="#ffe0e6" />
              </mesh>
            ))}
            <mesh position={[0, -0.005, 0]} rotation={[0, 0, Math.PI / 4]}>
              <boxGeometry args={[0.072, 0.072, 0.03]} />
              <meshBasicMaterial color="#ffe0e6" />
            </mesh>
          </group>
          <pointLight color="#ff6a80" intensity={0.5} distance={3} position={[0, 0.8, 0]} />
        </group>
      ))}
    </group>
  );
}

function Fallen() {
  return (
    <group position={[FALLEN.x, floorY(FALLEN.x, FALLEN.z) + 0.75, FALLEN.z]} rotation={[0, FALLEN.a, 0]}>
      <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
        <cylinderGeometry args={[0.75, 0.85, FALLEN.len, 10]} />
        <meshLambertMaterial color="#5a3e26" flatShading />
      </mesh>
      <mesh position={[0, 0.62, 0.6]} scale={[1, 0.25, 2.6]}>
        <sphereGeometry args={[0.6, 8, 6]} />
        <meshLambertMaterial color="#4f7a32" />
      </mesh>
      <mesh position={[0, 0, FALLEN.len / 2]}>
        <circleGeometry args={[0.78, 12]} />
        <meshLambertMaterial color="#b48a58" />
      </mesh>
    </group>
  );
}

function OwlGlade() {
  const lid = useRef<THREE.Group>(null);
  useFrame(() => {
    if (lid.current) lid.current.rotation.x = q("dw_chest") >= 1 ? -1.6 : 0;
  });
  return (
    <group>
      {/* The pool and its stone rim (the rim is what stops you). */}
      <mesh position={[POOL.x, floorY(POOL.x, POOL.z) + 0.04, POOL.z]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[POOL.r, 28]} />
        <meshLambertMaterial color="#2a5a6a" emissive="#16384a" emissiveIntensity={0.35} />
      </mesh>
      <mesh position={[POOL.x, floorY(POOL.x, POOL.z) + 0.05, POOL.z]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[POOL.r * 0.45, 20]} />
        <meshBasicMaterial color="#6aa0b0" transparent opacity={0.22} depthWrite={false} />
      </mesh>
      {[...Array(16)].map((_, i) => {
        const a = (i / 16) * Math.PI * 2;
        const s = 0.35 + hash(i * 3) * 0.2;
        return (
          <mesh geometry={rockGeo(s)} key={i} position={[POOL.x + Math.sin(a) * (POOL.r + 0.25), floorY(POOL.x + Math.sin(a) * (POOL.r + 0.25), POOL.z + Math.cos(a) * (POOL.r + 0.25)) + s * 0.6, POOL.z + Math.cos(a) * (POOL.r + 0.25)]} scale={[1.3, 1, 1]} rotation={[0, a, 0]}>
            <meshLambertMaterial color="#9d7f5c" />
          </mesh>
        );
      })}
      {/* Stone owl on a round plinth, facing the north walk-in. Soft shaft so the clearing isn't a dark pit. */}
      <mesh position={[POOL.x, floorY(POOL.x, POOL.z) + 8.4, POOL.z]} rotation={[0.18, 0.4, 0]}>
        <planeGeometry args={[3.0, 10]} />
        <meshBasicMaterial color="#fff4c0" map={shaftTexture()} transparent opacity={0.16} depthWrite={false} side={THREE.DoubleSide} blending={THREE.AdditiveBlending} />
      </mesh>
      <mesh position={[OWL.x, floorY(OWL.x, OWL.z) + 8.0, OWL.z]} rotation={[0.12, -0.2, 0]}>
        <planeGeometry args={[2.0, 9]} />
        <meshBasicMaterial color="#ffe9a0" map={shaftTexture()} transparent opacity={0.14} depthWrite={false} side={THREE.DoubleSide} blending={THREE.AdditiveBlending} />
      </mesh>
      <pointLight color="#ffe7a8" intensity={0.7} distance={10} position={[OWL.x, floorY(OWL.x, OWL.z) + 3.2, OWL.z]} />
      <group position={[OWL.x, floorY(OWL.x, OWL.z), OWL.z]} rotation={[0, Math.PI, 0]}>
        <mesh position={[0, 0.28, 0]} receiveShadow>
          <cylinderGeometry args={[0.7, 0.82, 0.56, 10]} />
          <meshLambertMaterial color="#6e6e64" flatShading />
        </mesh>
        <mesh position={[0, 0.58, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.7, 10]} />
          <meshLambertMaterial color="#8a8a7c" />
        </mesh>
        <mesh position={[0, 1.35, 0]} scale={[1, 1.35, 0.92]} castShadow>
          <sphereGeometry args={[0.52, 10, 8]} />
          <meshLambertMaterial color="#8a8a7c" flatShading />
        </mesh>
        <mesh position={[0, 2.05, 0]} castShadow>
          <sphereGeometry args={[0.36, 10, 8]} />
          <meshLambertMaterial color="#8a8a7c" flatShading />
        </mesh>
        {[-1, 1].map((s) => (
          <group key={s}>
            <mesh position={[s * 0.55, 1.35, 0.05]} rotation={[0.15, 0, s * 0.55]} scale={[0.22, 0.7, 0.85]} castShadow>
              <cylinderGeometry args={[0.45, 0.25, 1.1, 8]} />
              <meshLambertMaterial color="#7e7e72" flatShading />
            </mesh>
            <mesh position={[s * 0.14, 2.1, -0.3]}>
              <sphereGeometry args={[0.1, 8, 6]} />
              <meshBasicMaterial color="#e8d070" />
            </mesh>
            <mesh position={[s * 0.22, 2.4, 0]} rotation={[0, 0, -s * 0.4]}>
              <coneGeometry args={[0.08, 0.24, 4]} />
              <meshLambertMaterial color="#8a8a7c" />
            </mesh>
          </group>
        ))}
        <mesh position={[0, 1.98, -0.36]} rotation={[-Math.PI / 2, 0, 0]}>
          <coneGeometry args={[0.06, 0.16, 4]} />
          <meshLambertMaterial color="#b09040" />
        </mesh>
      </group>
      {/* The old stump with a chest set into its top. */}
      <group position={[STUMP.x, floorY(STUMP.x, STUMP.z), STUMP.z]}>
        <mesh position={[0, 0.45, 0]} castShadow>
          <cylinderGeometry args={[0.95, 1.15, 0.9, 10]} />
          <meshLambertMaterial color="#5a3e26" flatShading />
        </mesh>
        <mesh position={[0, 0.905, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.95, 12]} />
          <meshLambertMaterial color="#b48a58" />
        </mesh>
        <group position={[0, 0.9, 0]}>
          <mesh position={[0, 0.25, 0]}>
            <boxGeometry args={[0.9, 0.5, 0.6]} />
            <meshLambertMaterial color="#7a4a22" />
          </mesh>
          <group ref={lid} position={[0, 0.5, 0.3]}>
            <mesh position={[0, 0.1, -0.3]}>
              <boxGeometry args={[0.92, 0.2, 0.62]} />
              <meshLambertMaterial color="#8a5628" />
            </mesh>
          </group>
          <mesh position={[0, 0.3, -0.31]}>
            <boxGeometry args={[0.16, 0.16, 0.04]} />
            <meshLambertMaterial color="#d8b040" />
          </mesh>
        </group>
      </group>
    </group>
  );
}

function Shafts() {
  return (
    <group>
      {GLADES.map((g, gi) =>
        [0, 1, 2, 3].map((i) => {
          const a = hash(i * 7 + gi * 3) * Math.PI * 2;
          const rr = 3 + hash(i * 5 + gi) * (g.r - 7);
          return (
            <mesh key={`${gi}${i}`} position={[g.x + Math.sin(a) * rr, floorY(g.x + Math.sin(a) * rr, g.z + Math.cos(a) * rr) + 6, g.z + Math.cos(a) * rr]} rotation={[0, a, 0.25]}>
              <planeGeometry args={[2.0, 13]} />
              <meshBasicMaterial color="#fff4c0" map={shaftTexture()} transparent opacity={0.1} depthWrite={false} side={THREE.DoubleSide} blending={THREE.AdditiveBlending} />
            </mesh>
          );
        }),
      )}
    </group>
  );
}

/** Soft round glow so fireflies read as motes, not square pixels (Run 286). Shared with the flag-off far realm. */
let fireflyDot: THREE.CanvasTexture | null = null;
function fireflyTex() {
  if (fireflyDot) return fireflyDot;
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d")!;
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, "rgba(255,255,255,1)");
  grd.addColorStop(0.35, "rgba(255,255,255,0.55)");
  grd.addColorStop(0.7, "rgba(255,255,255,0.1)");
  grd.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grd;
  g.fillRect(0, 0, 64, 64);
  fireflyDot = new THREE.CanvasTexture(c);
  fireflyDot.needsUpdate = true;
  return fireflyDot;
}

function Fireflies() {
  const ref = useRef<THREE.Points>(null);
  const geo = useMemo(() => {
    const p = new Float32Array(60 * 3);
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(p, 3));
    return g;
  }, []);
  const map = useMemo(() => fireflyTex(), []);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    const pos = geo.getAttribute("position") as THREE.BufferAttribute;
    for (let i = 0; i < 60; i++) {
      const gl = GLADES[i % 2]!;
      const a = hash(i) * Math.PI * 2 + t * 0.08 * (hash(i * 3) - 0.5);
      const rr = 2 + hash(i * 2) * (gl.r - 4);
      pos.setXYZ(i, gl.x + Math.sin(a) * rr + Math.sin(t * 0.7 + i) * 0.6, floorY(gl.x, gl.z) + 0.8 + hash(i * 4) * 2.5 + Math.sin(t * 1.3 + i) * 0.3, gl.z + Math.cos(a) * rr);
    }
    pos.needsUpdate = true;
  });
  return (
    <points ref={ref} geometry={geo} frustumCulled={false}>
      <pointsMaterial
        map={map}
        color="#e8ff9a"
        size={0.09}
        sizeAttenuation
        transparent
        opacity={0.9}
        blending={THREE.AdditiveBlending}
        depthWrite={false}
        toneMapped={false}
      />
    </points>
  );
}

export function Deepwood() {
  const root = useRef<THREE.Group>(null);
  useFrame(() => {
    if (root.current) root.current.visible = onDeepwood() || ISLAND_ON;
  });
  return (
    <group ref={root} visible={false}>
      <Ground />
      <Trees list={RINGS[0]!} />
      <Trees list={RINGS[1]!} />
      <Trees list={INNER[0]!} />
      <Trees list={INNER[1]!} />
      <Boulders />
      <Logs />
      <Ferns />
      <Mushrooms />
      <Fallen />
      <OwlGlade />
      <RootArch />
      <Shafts />
      <Fireflies />
    </group>
  );
}
