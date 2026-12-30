import { rockDetailMaterial, smoothByPosition, subdivideRock, rockGeo } from "./rockMat";
import { payOnce } from "./discovery";
import { StaticMerge } from "./staticMerge"; // Run 148 PERF_MERGE
import { useLayoutEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { heightAt } from "./field";
import { live } from "./live";
import { lamb } from "./mats";
import { useGame } from "../store";
import { sfx } from "../audio";
import { hash2, rockWallGeo, type WallRow } from "./rockWall";
import { POND_GORGE,
  CAVE,
  CHAMBER,
  CLEFT,
  CRYSTAL,
  MINE,
  PASS,
  RANGE_HALF,
  RANGE_X0,
  RANGE_X1,
  RANGE_Z,
  pathDist,
  rangeLift,
} from "./rangeData";
import { useDisposable } from "./useDisposable";
import { LushTree } from "./lush/trees";
import { TownHouse } from "./market";
import { ISLAND_ON, vnoise } from "./island/islandShape";

function columnOpen(x: number) {
  for (let z = RANGE_Z - RANGE_HALF; z <= RANGE_Z + RANGE_HALF; z += 10) {
    if (pathDist(x, z, PASS) < 11) return true;
    if (pathDist(x, z, CAVE) < 6) return true;
    if (pathDist(x, z, MINE) < 6) return true;
    if (pathDist(x, z, CLEFT) < 5.5) return true;
    if (pathDist(x, z, POND_GORGE) < 7) return true;
  }
  return false;
}

/** Pass 5: crest share by clearance from the walk tubes (pass, cave, mine, cleft, chamber): rock is buried within
 *  3 m of a tube edge and rises to full height 26 m out, so the range is one connected ridge with real gorges
 *  instead of separate blocks with whole columns cut away. Collision is collideRange (unchanged). */
const TUBES: [{ x: number; z: number }[], number][] = [
  [PASS, 6.4],
  [CAVE, 5.2],
  [MINE, 5.2],
  [CLEFT, 4.8],
  [POND_GORGE, 6.0],
];
function gorgeCarve(x: number, z: number) {
  let d = Math.hypot(x - CHAMBER.x, z - CHAMBER.z) - CHAMBER.r;
  for (const [pts, half] of TUBES) d = Math.min(d, pathDist(x, z, pts) - half);
  // NUM-228: the slot walls rose to full height only ~8 m out from the path (island), so the gap sides read as
  // near-vertical thin blades and pointed fins. Reach full height about 48 m out, so each gap wall slopes back
  // into the mountain at roughly 35-45 degrees and meets the ground on a wide base.
  const u = Math.max(0, Math.min(1, ISLAND_ON ? (d - 1) / 48 : (d - 1.5) / 46));
  return u * u * (3 - 2 * u);
}

const ROCK_LOW = new THREE.Color("#5e564c");
const ROCK_MID = new THREE.Color("#76706a");
const ROCK_HI = new THREE.Color("#85837e");
const UPPER_ROCK = new THREE.Color("#85847e");
const MOSS = new THREE.Color("#4f6a32");
const TURF = new THREE.Color("#557a30");

/**
 * The border range: faceted ridge pieces rather than boxes, so it reads as mountains, not a town wall.
 * Openings keep the old column rule, and Ribs/Mouth still frame them.
 */
function rangeGeo() {
  const H = RANGE_HALF + 2;
  // Pass 5: 13 rows (smoother ridge). The Field side (d < 0) keeps its steep wall; the island side falls away in long
  // concave foothill slopes, so from the north the range rises out of the ground instead of standing on it.
  const NR = 12;
  const rows: WallRow[] = Array.from({ length: NR + 1 }, (_, r) => {
    const d = -H + (2 * H * r) / NR;
    const zn = Math.abs(d) / H;
    const k = d <= 0 ? 1 - Math.pow(zn, 1.7) : Math.pow(1 - zn, 1.45) * (1 - 0.08 * zn);
    return { d, k: r === 0 || r === NR ? 0 : k };
  });
  return rockWallGeo({
    zc: RANGE_Z,
    x0: RANGE_X0,
    x1: RANGE_X1,
    step: 14,
    rows,
    jitter: 7,
    ground: heightAt,
    crest: (x, base) => {
      const ix = Math.round(x / 7);
      if (ISLAND_ON) {
        // Pass 6 (island): rolling massifs (smooth noise) with smaller jitter, instead of a per-column sawtooth.
        const roll = vnoise(x * 0.012 + 7.7, 2.3) * 0.7 + vnoise(x * 0.031 - 1.1, 5.9) * 0.3;
        const top = Math.max(54, base + 30) + (roll - 0.4) * 46 + (hash2(ix, 3) - 0.5) * 9;
        // the two ends shoulder down into the foothills instead of stopping as a sheer cut
        const u = Math.min(1, Math.max(0, Math.min(x - RANGE_X0, RANGE_X1 - x) / 60));
        const e = 0.4 + 0.6 * u * u * (3 - 2 * u);
        return base + (top - base) * e;
      }
      const top = Math.max(54, base + 30) + (hash2(ix, 3) - 0.35) * 26 + (ix % 3 === 0 ? 8 : 0);
      return top;
    },
    open: columnOpen,
    carve: gorgeCarve,
    paint: ({ cy, ny, rel, rnd, out }) => {
      // Pass 5: soft, jittered height zones (the hard 40 m line read as a painted stripe from afar).
      const j = (rnd - 0.5) * 16;
      if (cy + j > 68 && ny > 0.35) out.copy(UPPER_ROCK);
      else if (cy + j > 60 && ny > 0.6) out.copy(UPPER_ROCK).lerp(ROCK_HI, 0.25);
      else {
        const u = Math.max(0, Math.min(1, (cy + j - 24) / 30));
        out.copy(ROCK_LOW).lerp(ROCK_MID, Math.min(1, u * 1.4)).lerp(ROCK_HI, u * rnd * 0.8);
      }
      // NUM-228: grass and moss patches on the lower slopes (up-facing facets, broken up by noise).
      if (cy + j < 32 && ny > 0.62) out.lerp(MOSS, 0.6);
      if (rel + j * 0.3 < 20 && ny > 0.5) out.lerp(TURF, 0.55 * Math.min(1, (ny - 0.5) / 0.25) * (1 - Math.max(0, rel + j * 0.3 - 8) / 12) * (0.45 + 0.55 * rnd));
      // Pass 6: the foot grows out of the turf — the lowest facets take the meadow tone whatever their slope, so the
      // rock has no hard bottom edge against the grass.
      const foot = 1 - Math.max(0, Math.min(1, (rel + j * 0.4 - 3) / 12));
      if (foot > 0) out.lerp(TURF, foot * 0.85);
    },
  });
}

function Rocks() {
  const geo = useDisposable(() => smoothByPosition(subdivideRock(rangeGeo(), { amp: 4.2, freq: 0.05, ground: heightAt }), 44), []); // Run 177 CLIFF_SOLID
  useLayoutEffect(() => () => geo.dispose(), [geo]);
  return (
    <mesh geometry={geo} receiveShadow castShadow={live.quality === "high"}>
      <primitive object={rockDetailMaterial(0.06, 1.4, { natural228: true, strataY: 0.2, warp: 0.09, warpAmp: 4.5, gateXZ: 0.06, gateLo: 0.5, gateHi: 0.72 })} attach="material" />
    </mesh>
  );
}

function Ribs({ pts, half, tall }: { pts: { x: number; z: number }[]; half: number; tall: number }) {
  const ribs: { x: number; z: number; y: number }[] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i]!;
    const b = pts[i + 1]!;
    for (let t = 0; t <= 1; t += 0.34) {
      const x = a.x + (b.x - a.x) * t;
      const z = a.z + (b.z - a.z) * t;
      ribs.push({ x, z, y: heightAt(x, z) });
    }
  }
  // Run 148 PERF_MERGE (iPad): every rib was 3-4 draws (~140 across the passes, drawn from the village); bake them,
  // three ribs (one span) per bake: a whole-pass bake was over the camera's 24 m "too big to be a wall" cut, so the
  // camera stopped pulling in front of the ribs (CAM_RIBS).
  return (
    <group>
      {Array.from({ length: Math.ceil(ribs.length / 3) }, (_, ci) => (
      <StaticMerge key={ci}>
      {ribs.slice(ci * 3, ci * 3 + 3).map((r, k) => { const i = ci * 3 + k; return (
        <group key={i} position={[r.x, r.y, r.z]}>
          <mesh position={[-(half + 1.4), tall * 0.45, 0]} castShadow receiveShadow>
            <boxGeometry args={[2.6, tall, 3.2]} />
            {lamb("#5c4a3c", { kind: "stone" })}
          </mesh>
          <mesh position={[half + 1.4, tall * 0.45, 0]} castShadow receiveShadow>
            <boxGeometry args={[2.6, tall, 3.2]} />
            {lamb(i % 4 === 0 ? "#6a5644" : "#5c4a3c", { kind: "stone" })}
          </mesh>
          <mesh position={[0, tall, 0]} castShadow>
            <boxGeometry args={[half * 2 + 4, 2.2, 3.2]} />
            {lamb("#4a3c32", { kind: "stone" })}
          </mesh>
          {i % 3 === 1 ? (
            <mesh position={[0, tall - 0.4, 0]}>
              <boxGeometry args={[0.35, 0.35, half * 1.4]} />
              {lamb("#3f6a32")}
            </mesh>
          ) : null}
        </group>
      ); })}
      </StaticMerge>
      ))}
    </group>
  );
}

function Mouth({ x, z, half, h }: { x: number; z: number; half: number; h: number }) {
  const y = heightAt(x, z);
  return (
    <group>
      <mesh position={[x, y + h * 0.55, z - (half + 2.2)]} castShadow>
        <boxGeometry args={[6, h * 1.2, 4]} />
        {lamb("#6a5644", { kind: "stone" })}
      </mesh>
      <mesh position={[x, y + h * 0.55, z + (half + 2.2)]} castShadow>
        <boxGeometry args={[6, h * 1.2, 4]} />
        {lamb("#6a5644", { kind: "stone" })}
      </mesh>
      <mesh position={[x, y + h + 1.2, z]} castShadow>
        <boxGeometry args={[6, 3, half * 2 + 8]} />
        {lamb("#5a4638", { kind: "stone" })}
      </mesh>
    </group>
  );
}

function Steps({ cx, half }: { cx: number; half: number }) {
  const pads = [];
  for (let i = -4; i <= 4; i++) {
    const z = RANGE_Z + i * 8;
    const lift = rangeLift(cx, z);
    const h = Math.max(0.45, lift);
    const gy = heightAt(cx, z);
    pads.push({ z, h, y: gy - lift + h * 0.5 });
  }
  return (
    <group>
      {pads.map((p, i) => (
        <mesh key={i} position={[cx, p.y, p.z]} receiveShadow castShadow>
          <boxGeometry args={[half * 2, p.h, 4]} />
          {lamb(i % 2 ? "#8e6c48" : "#6a5640", { kind: "stone" })}
        </mesh>
      ))}
    </group>
  );
}

function Lizard() {
  const ref = useRef<THREE.Group>(null);
  const hurt = useRef(0);
  useFrame((_, dt) => {
    if (!ref.current) return;
    const t = performance.now() * 0.001;
    const x = CHAMBER.x + Math.sin(t * 0.7) * 5;
    const z = CHAMBER.z + Math.cos(t * 0.5) * 4;
    ref.current.position.set(x, heightAt(x, z), z);
    ref.current.rotation.y = t;
    hurt.current -= dt;
    if (hurt.current <= 0 && Math.hypot(live.x - x, live.z - z) < 1.35) {
      hurt.current = 1.4;
      const g = useGame.getState();
      const hp = Math.max(1, (g.hp ?? 4) - 1);
      useGame.setState({ hp });
      live.banner = "A cave lizard nips your boot.";
    }
  });
  return (
    <group ref={ref}>
      <mesh position={[0, 0.35, 0]} castShadow>
        <boxGeometry args={[0.7, 0.35, 1.3]} />
        {lamb("#4a6a40")}
      </mesh>
      <mesh position={[0, 0.5, -0.7]} castShadow>
        <boxGeometry args={[0.4, 0.28, 0.4]} />
        {lamb("#3a5a32")}
      </mesh>
    </group>
  );
}

export function MountainRange() {
  const plates = useRef(0);
  const onPlate = useRef(-1);
  const boards = useRef<THREE.Mesh>(null);
  const gotCrystal = useRef(false);
  const gotLedge = useRef(false);
  const gotAlpine = useRef(false);
  const saw = useRef(false);
  useFrame(() => {
    const crystal = Boolean(useGame.getState().quests?.rangeCrystal);
    if (boards.current) boards.current.visible = !crystal;
    const emerging = live.z > 344 && Math.abs(live.x - 36) < 12;
    if (!saw.current && emerging && !useGame.getState().quests?.sawHigh) {
      saw.current = true;
      useGame.getState().setQuest("sawHigh", 1);
      live.banner = "The high country.";
      live.objective = "You walked through the mountain.";
      sfx.secretFound();
    }
    if (!gotCrystal.current && Math.hypot(live.x - CRYSTAL.x, live.z - CRYSTAL.z) < 1.6) {
      gotCrystal.current = true;
      if (!useGame.getState().quests?.rangeCrystal) {
        useGame.getState().setQuest("rangeCrystal", 1);
        payOnce("range#1", 18);
        live.banner = "A mountain crystal. The old mine answers it.";
        sfx.secretFound();
      }
    }
    if (!gotLedge.current && Math.hypot(live.x + 42, live.z - 256) < 2.2) {
      gotLedge.current = true;
      if (!useGame.getState().quests?.rangeLedge) {
        useGame.getState().setQuest("rangeLedge", 1);
        payOnce("range#2", 12);
        live.banner = "A cache on the ledge.";
        sfx.ok();
      }
    }
    if (!gotAlpine.current && Math.hypot(live.x - 20, live.z - 390) < 1.8) {
      gotAlpine.current = true;
      if (!useGame.getState().quests?.rangeCairn) {
        useGame.getState().setQuest("rangeCairn", 1);
        payOnce("range#3", 15);
        live.banner = "The cairn on the far side.";
        sfx.ok();
      }
    }
    if (crystal && Math.hypot(live.x - 158, live.z - 300) < 1.7 && !useGame.getState().quests?.rangeOre) {
      useGame.getState().setQuest("rangeOre", 1);
      payOnce("range#4", 22);
      live.banner = "You dug up old ore. +22 glimmers.";
      sfx.chime();
    }
    let plate = -1;
    const spots = [-4, 0, 4];
    for (let i = 0; i < 3; i++) {
      if (Math.hypot(live.x - (CHAMBER.x + spots[i]!), live.z - (CHAMBER.z + 4)) < 1.1) plate = i;
    }
    if (plate !== onPlate.current) {
      onPlate.current = plate;
      if (plate >= 0) {
        plates.current = plate === plates.current ? plates.current + 1 : plate === 0 ? 1 : 0;
        if (plates.current >= 3 && !useGame.getState().quests?.rangePlates) {
          useGame.getState().setQuest("rangePlates", 1);
          payOnce("range#5", 20);
          live.banner = "You stepped the plates in the right order. +20 glimmers.";
          sfx.secretFound();
        }
      }
    }
  });
  const south = PASS[0]!;
  const north = PASS[PASS.length - 1]!;
  return (
    <group>
      <Rocks />
      {!ISLAND_ON && (
        <>
          <Ribs pts={PASS} half={6.2} tall={8.2} />
          <Ribs pts={CAVE} half={3.4} tall={6.2} />
          <Ribs pts={MINE} half={3.2} tall={5.8} />
          <Ribs pts={CLEFT} half={3} tall={6} />
        </>
      )}
      {/* Pass 5: the pass-mouth keystones rested on the Ribs; with the island on the Ribs are gone and they floated. */}
      {!ISLAND_ON && PASS.map((p, i) =>
        i === 0 || i === PASS.length - 1 ? (
          <mesh geometry={rockGeo(1)} key={i} position={[p.x, heightAt(p.x, p.z) + 32, p.z]} rotation={[0.2, i * 0.9, 0]} scale={[13, 19, 10]} castShadow>
            {lamb("#a58566", { kind: "stone" })}
          </mesh>
        ) : null,
      )}
      {!ISLAND_ON && (
        <>
          <Mouth x={south.x} z={south.z} half={7} h={9} />
          <Mouth x={north.x} z={north.z} half={7} h={9} />
        </>
      )}
      {(() => {
        const lift = rangeLift(-42, 256);
        const top = heightAt(-42, 256);
        const h = Math.max(0.8, lift);
        return (
          <mesh position={[-42, top - lift + h * 0.5, 256]} castShadow receiveShadow>
            <boxGeometry args={[6, h, 8]} />
            {lamb("#8e6c48", { kind: "stone" })}
          </mesh>
        );
      })()}
      <Lizard />
      <mesh ref={boards} position={[170, heightAt(170, 266) + 1.6, 266]} castShadow>
        <boxGeometry args={[6, 3.2, 0.8]} />
        {lamb("#5a4030", { kind: "wood" })}
      </mesh>
      <mesh position={[CRYSTAL.x, heightAt(CRYSTAL.x, CRYSTAL.z) + 0.8, CRYSTAL.z]}>
        <octahedronGeometry args={[0.55, 0]} />
        {lamb("#7ec8e8", { emissive: "#9ad8f0", emit: 0.6 })}
      </mesh>
      <mesh geometry={rockGeo(1.5)} position={[14, heightAt(14, 286) + 0.8, 286]} castShadow>
        {lamb("#715a3d", { kind: "stone" })}
      </mesh>
      <mesh position={[22, heightAt(22, 300) + 0.05, 300]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[2.4, 12]} />
        {lamb("#2a6a88")}
      </mesh>
      {[-4, 0, 4].map((x, i) => (
        <mesh key={x} position={[CHAMBER.x + x, heightAt(CHAMBER.x, CHAMBER.z) + 0.08, CHAMBER.z + 4]}>
          <boxGeometry args={[1.3, 0.12, 1.3]} />
          {lamb(i === 2 ? "#c9a24a" : "#8a8478")}
        </mesh>
      ))}
      <mesh position={[CHAMBER.x, heightAt(CHAMBER.x, CHAMBER.z) + 2.2, CHAMBER.z - 6]}>
        <boxGeometry args={[3.2, 1.4, 0.2]} />
        {lamb("#c4a060")}
      </mesh>
      <ForestSide />
      <HighCountry />
    </group>
  );
}

function ForestSide() {
  const y = heightAt(-6, 248);
  return (
    <group position={[-6, y, 248]}>
      {/* Pass 6: lush pines (were cone-on-a-box toys) */}
      {[0, 1, 2, 3].map((i) => {
        // NUM-88 (Kal t1473u: pines floating in midair): each pine stands on the ground under ITS OWN spot, not on the
        // one height sampled at the group's centre 8 m away.
        const lx = Math.cos(i) * 8, lz = -4 + (i % 2) * 3;
        return <LushTree key={i} kind="pine" variant={i} scale={0.6 + (i % 2) * 0.15} rotation={[0, i * 1.7, 0]} position={[lx, heightAt(-6 + lx, 248 + lz) - y - 0.1, lz]} />;
      })}
      {[0, 1, 2, 3, 4].map((i) => (
        <mesh key={i} position={[4 + i, 0.2, 2]}>
          <coneGeometry args={[0.14, 0.32, 5]} />
          {lamb(i % 2 ? "#e090a8" : "#f0d060")}
        </mesh>
      ))}
    </group>
  );
}

function HighCountry() {
  const x = 24;
  const z = 378;
  const y = heightAt(x, z);
  const goat = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (!goat.current) return;
    const t = clock.elapsedTime * 0.3;
    const gx = 48 + Math.sin(t) * 5;
    const gz = 400 + Math.cos(t * 0.7) * 3;
    goat.current.position.set(gx, heightAt(gx, gz), gz);
  });
  return (
    <group>
      {/* Pass 6: on the island the foothills roll through here, so the old flat high-country disc would float. */}
      {ISLAND_ON ? null : (
        <mesh position={[x, y + 0.04, z]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <circleGeometry args={[42, 20]} />
          {lamb("#8a9488")}
        </mesh>
      )}
      {/* Pass 6: a stacked-stone cairn (was a grey box) */}
      {[
        [0, 0.3, 0, 0.62, 0.55, 0.58, 1],
        [0.05, 0.85, 0.02, 0.5, 0.45, 0.46, 3],
        [-0.03, 1.32, 0, 0.4, 0.38, 0.38, 5],
        [0.02, 1.72, 0.03, 0.3, 0.3, 0.28, 2],
      ].map(([x, yy, z, sx, sy, sz, v], k) => (
        <mesh key={`cn${k}`} geometry={rockGeo(1, v)} position={[20 + x!, heightAt(20, 390) + yy!, 390 + z!]} rotation={[0, k * 1.3, 0]} scale={[sx!, sy!, sz!]} castShadow>
          {lamb(k % 2 ? "#9aa0a4" : "#8a8e8c", { kind: "stone" })}
        </mesh>
      ))}
      {/* Pass 6: a little shepherd's cottage (Market house kit) instead of a box with a slab lid */}
      <group position={[55, (ISLAND_ON ? heightAt(55, 360) : y) - 0.1, 360]} rotation={[0, Math.PI, 0]} scale={0.55}>
        <TownHouse w={5.2} d={4.2} h={4.4} i={4} plaster="#d8d0c0" />
      </group>
      {[0, 1, 2].map((i) => (
        <LushTree key={i} kind="pine" variant={i + 1} scale={0.45 + i * 0.08} rotation={[0, i * 2.1, 0]} position={[10 + i * 8, heightAt(10 + i * 8, 410) - 0.1, 410]} />
      ))}
      <group ref={goat}>
        {/* Pass 6: a goat from tapered round forms (was two boxes): barrel body, neck, head, horns, legs */}
        <mesh position={[0, 0.58, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[0.2, 0.22, 0.78, 10]} />
          {lamb("#d8d4cc")}
        </mesh>
        <mesh position={[0, 0.78, -0.42]} rotation={[0.7, 0, 0]}>
          <cylinderGeometry args={[0.08, 0.11, 0.3, 8]} />
          {lamb("#d8d4cc")}
        </mesh>
        <mesh position={[0, 0.9, -0.55]} rotation={[1.2, 0, 0]}>
          <cylinderGeometry args={[0.06, 0.1, 0.24, 8]} />
          {lamb("#eeeae2")}
        </mesh>
        {[-1, 1].map((sx) => (
          <mesh key={`h${sx}`} position={[sx * 0.05, 1.02, -0.5]} rotation={[-0.6, 0, sx * 0.25]}>
            <coneGeometry args={[0.025, 0.18, 5]} />
            {lamb("#6a6050")}
          </mesh>
        ))}
        {[-1, 1].flatMap((sx) =>
          [-0.28, 0.28].map((lz) => (
            <mesh key={`l${sx}${lz}`} position={[sx * 0.12, 0.2, lz]}>
              <cylinderGeometry args={[0.03, 0.025, 0.42, 6]} />
              {lamb("#c8c2b6")}
            </mesh>
          )),
        )}
      </group>
    </group>
  );
}
