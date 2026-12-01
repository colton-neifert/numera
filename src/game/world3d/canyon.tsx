import { rockDetailMaterial, smoothByPosition, subdivideRock, rockGeo } from "./rockMat";
import { payOnce } from "./discovery";
import { useLayoutEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { fieldHeight, heightAt } from "./field";
import { live } from "./live";
import { lamb } from "./mats";
import { registerWaterRibbon } from "./lush/waterRuns";
import { useGame } from "../store";
import { sfx } from "../audio";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { rockWallGeo, type FacetPaint, type WallRow } from "./rockWall";
import { CLEFT_X, DECK, NOTCH_X, N_WALL, RIVER_Z, S_WALL, WALL_HALF, canyonLift } from "./canyonData";
import { useDisposable } from "./useDisposable";
import { VolumeFall, FAR_CLIFF_FALL, fallMaterial } from "./waterArt";
import { creekBedMaterial, creekWaterMaterial, spillGeo } from "./fallsMesh";
import { waterMaterial } from "./lush/water";
import { StaticMerge } from "./staticMerge";

function openAt(x: number, north: boolean) {
  if (Math.abs(x) < 8) return true;
  if (north && Math.abs(x + 180) < 8) return true;
  if (north && Math.abs(x - NOTCH_X) < 8) return true; // Run 117: the south trail's notch
  if (!north && Math.abs(x - CLEFT_X) < 7) return true; // and its cleft
  if (!north && Math.abs(x + 120) < 7) return true;
  if (!north && Math.abs(x - 170) < 6) return true;
  return false;
}

const C_TOP = new THREE.Color("#5f9a3a");
const C_ROCK = new THREE.Color("#9a7c5e");
const C_ROCK2 = new THREE.Color("#7e6450");
const C_BAND = new THREE.Color("#b08a64");

/** Gorge walls: steep faceted cliffs with a grassy lip and banded strata, instead of stacked boxes. */
/** The built canyon wall, so the far-cliff source can sit on its real (subdivided, jittered) surface. */
let cliffGeoNow: THREE.BufferGeometry | null = null;
function cliffSurfaceY(x: number, z: number): number | null {
  const g = cliffGeoNow;
  if (!g) return null;
  const p = g.getAttribute("position")!;
  let best: number | null = null;
  for (let i = 0; i + 2 < p.count; i += 3) {
    const ax = p.getX(i), bx = p.getX(i + 1), cx = p.getX(i + 2);
    if ((ax < x && bx < x && cx < x) || (ax > x && bx > x && cx > x)) continue;
    const az = p.getZ(i), bz = p.getZ(i + 1), cz = p.getZ(i + 2);
    if ((az < z && bz < z && cz < z) || (az > z && bz > z && cz > z)) continue;
    const d = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz);
    if (Math.abs(d) < 1e-9) continue;
    const u = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / d;
    const v = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / d;
    if (u < 0 || v < 0 || u + v > 1) continue;
    const y = u * p.getY(i) + v * p.getY(i + 1) + (1 - u - v) * p.getY(i + 2);
    if (best == null || y > best) best = y;
  }
  return best;
}

function Cliffs() {
  const geo = useDisposable(() => {
    const paint: FacetPaint = ({ ny, rel, rnd, out }) => {
      if (ny > 0.8 && rel > 20) out.copy(C_TOP).lerp(C_ROCK, rnd * 0.2);
      else if (Math.floor(rel / 7) % 2 === 0) out.copy(C_ROCK).lerp(C_BAND, rnd * 0.6);
      else out.copy(C_ROCK2).lerp(C_ROCK, rnd * 0.5);
    };
    const W = WALL_HALF + 0.6;
    const rows: WallRow[] = [
      { d: -W - 1.2, k: 0 },
      { d: -W + 0.4, k: 0.5 },
      { d: -W + 1.6, k: 0.94 },
      { d: -2, k: 1 },
      { d: 2, k: 1 },
      { d: W - 1.6, k: 0.94 },
      { d: W - 0.4, k: 0.5 },
      { d: W + 1.2, k: 0 },
    ];
    const crest = (x: number, base: number) => base + 36 + (Math.sin(x * 0.11) * 0.5 + 0.5) * 12;
    const parts = [true, false].map((north) =>
      rockWallGeo({
        zc: north ? N_WALL : S_WALL,
        x0: -390,
        x1: 390,
        step: 14,
        rows,
        jitter: 5,
        seed: north ? 11 : 23,
        ground: heightAt,
        crest,
        open: (x) => openAt(x, north),
        paint,
      }),
    );
    const merged = mergeGeometries(parts)!;
    parts.forEach((p) => p.dispose());
    const out = smoothByPosition(subdivideRock(merged, { amp: 2.8, freq: 0.045, ground: heightAt }), 38); // Run 177 CLIFF_SOLID
    cliffGeoNow = out;
    return out;
  }, []);
  useLayoutEffect(() => () => geo.dispose(), [geo]);
  return (
    <mesh geometry={geo} receiveShadow castShadow={live.quality === "high"}>
      <primitive object={rockDetailMaterial(0.06, 1.4)} attach="material" />
    </mesh>
  );
}

/**
 * Run 140: the gorge river's surface at x. It used to be one flat height taken at x = 0, which is the bridge deck
 * (canyonLift +13 m), so the whole river floated ~12 m over the gorge floor. Now it follows the floor: a hand over the
 * lowest ground across the channel (the floor slopes across it in places), skipping the deck's footprint.
 */
export function riverY(x: number, w = 4.2) {
  const sx = Math.abs(x) < 4.5 ? (x < 0 ? -4.5 : 4.5) : x;
  let lo = Infinity;
  for (const dz of [-w / 2, -w / 4, 0, w / 4, w / 2]) lo = Math.min(lo, fieldHeight(sx, RIVER_Z + dz));
  return lo + 0.1;
}

function waterStrip(x0: number, x1: number, z: number, w: number) {
  const g = new THREE.PlaneGeometry(Math.abs(x1 - x0), w, Math.ceil(Math.abs(x1 - x0) / 4), 1);
  g.rotateX(-Math.PI / 2);
  const cx = (x0 + x1) / 2;
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) pos.setY(i, riverY(cx + pos.getX(i), w));
  g.computeBoundingBox();
  g.computeBoundingSphere();
  const edge = new Float32Array(g.attributes.position.count);
  edge.fill(0.25);
  g.setAttribute("aEdge", new THREE.BufferAttribute(edge, 1));
  return { g, x: (x0 + x1) / 2, z };
}

function Bridge() {
  const slabs = [];
  for (let z = N_WALL + 16; z >= S_WALL - 16; z -= 3.2) {
    const lift = canyonLift(0, z);
    if (lift < 0.4) continue;
    const top = heightAt(0, z);
    slabs.push({ z, y: top - 0.16, broken: z < -286 && z > -294 });
  }
  const y0 = heightAt(6, RIVER_Z);
  return (
    <group>
      {slabs.map((s, i) => (
        <group key={i} position={[0, s.y, s.z]}>
          <mesh receiveShadow castShadow>
            <boxGeometry args={[s.broken ? 4.2 : 6.4, 0.4, 3.3]} />
            {lamb(i % 5 === 0 ? "#a09078" : "#8a7b68", { kind: "stone" })}
          </mesh>
          {s.broken ? null : (
            <>
              <mesh position={[-3.5, 0.55, 0]}>
                <boxGeometry args={[0.35, 0.7, 2.4]} />
                {lamb("#6e624e", { kind: "stone" })}
              </mesh>
              <mesh position={[3.5, 0.55, 0]}>
                <boxGeometry args={[0.35, 0.7, 2.4]} />
                {lamb("#6e624e", { kind: "stone" })}
              </mesh>
            </>
          )}
          {i % 7 === 2 ? (
            <mesh position={[2.2, 0.7, 0]}>
              <boxGeometry args={[0.5, 0.35, 0.15]} />
              {lamb("#c4a060")}
            </mesh>
          ) : null}
        </group>
      ))}
      {[-276, -289, -302].map((z) => (
        <group key={z}>
          {[-5.6, 5.6].map((x) => (
            <mesh key={x} position={[x, y0 + DECK * 0.45, z]} castShadow>
              <boxGeometry args={[1.5, DECK * 0.9, 1.6]} />
              {lamb("#6a5a48", { kind: "stone" })}
            </mesh>
          ))}
          <mesh position={[0, y0 + 6.2, z]}>
            <boxGeometry args={[10, 1.4, 1.3]} />
            {lamb("#5c4e40", { kind: "stone" })}
          </mesh>
        </group>
      ))}
    </group>
  );
}

function River() {
  const strips = useMemo(() => {
    const l = [waterStrip(-250, -20, RIVER_Z, 4.2), waterStrip(20, 175, RIVER_Z, 3.6)];
    // Look pass 3g: no grass through the canyon river or on its banks.
    l.forEach((s, i) => s.g.index && registerWaterRibbon(`canyonRiver${i}`, s.g.getAttribute("position").array, s.g.index.array, s.x, 0, s.z));
    return l;
  }, []);
  return (
    <group>
      {strips.map((s, i) => (
        <mesh key={i} geometry={s.g} position={[s.x, 0, s.z]} material={waterMaterial()} />
      ))}
      {[-210, -150, -100, 40, 90, 140].map((x) => (
        <mesh geometry={rockGeo(0.55)} key={x} position={[x, riverY(x) + 0.1, RIVER_Z + (x % 2 ? 0.8 : -0.6)]} castShadow>
          {lamb("#866c48", { kind: "stone" })}
        </mesh>
      ))}
    </group>
  );
}

function cliffCrestY(x: number) {
  // Same crest the Cliffs() mesh uses, so the source sits on the grassy lip.
  return fieldHeight(x, N_WALL) + 36 + (Math.sin(x * 0.11) * 0.5 + 0.5) * 12;
}

function Falls() {
  const x = -240;
  const z = N_WALL - WALL_HALF - 1.6;
  const yFoot = riverY(x);
  const innerH = Math.max(18, cliffCrestY(x) - yFoot - 2);
  const outer = FAR_CLIFF_FALL;
  const outerY = fieldHeight(outer.x, -257) + 0.06;
  const lipY = cliffCrestY(outer.x);
  // Run 376: the curtain top sits on the real rock lip (subdivided crest), so the crest pool can spill into it.
  const lip = useMemo(() => {
    let prev: { z: number; y: number } | null = null;
    for (let z = N_WALL - 1; z <= outer.z; z += 0.25) {
      const y = cliffSurfaceY(outer.x, z);
      if (y == null) continue;
      if (prev && prev.y - y > 1.5) return prev;
      prev = { z, y };
    }
    return null;
  }, [outer.x, outer.z]);
  const outerH = lip ? (lip.y + 0.05 - outerY) / (0.5 + 0.5 * Math.cos(0.175)) + 0.2 : Math.max(18, lipY - outerY - 0.8);
  return (
    <group>
      {/* Improved inner-gorge fall (was a flat 12 m water plane). */}
      <VolumeFall x={x} y={yFoot} z={z} yaw={Math.PI} h={innerH} fallW={4.2} pool={3.4} poolZ={Math.abs(RIVER_Z - z)} sourceD={2.2} />
      {/* Keep the little glint at the old hollow so anything that hunted it still finds it. */}
      <mesh position={[x, yFoot + 0.45, N_WALL - WALL_HALF + 0.2]}>
        <octahedronGeometry args={[0.4, 0]} />
        {lamb("#7ec8e8", { emissive: "#9ad8f0", emit: 0.5 })}
      </mesh>
      {/* Source sits on the grassy crest, then a short run to the lip — no floating disc. */}
      <FarCliffSource x={outer.x} lipY={lipY} lipZ={outer.z} top={[outerY + outerH * (0.5 + 0.5 * Math.cos(0.175)), outer.z + 0.28 - (outerH / 2) * Math.sin(0.175)]} />
      <VolumeFall x={outer.x} y={outerY} z={outer.z} yaw={outer.yaw} h={outerH} fallW={outer.fallW} pool={0} poolZ={1.4} source={false} lipFoam={false} lean={0.175} />
    </group>
  );
}

function FarCliffSource({ x, lipY, top }: { x: number; lipY: number; lipZ: number; top: [number, number] }) {
  // Sit a rock-rimmed basin INTO the real crest surface just behind the curtain top, and
  // spill from its near edge down the rock into the top of the strands. No floating disc.
  const site = useMemo(() => {
    const prof: { z: number; y: number }[] = [];
    for (let z = N_WALL - 3; z <= top[1] + 0.01; z += 0.25) {
      const y = cliffSurfaceY(x, z);
      if (y != null) prof.push({ z, y });
    }
    // Basin centre: the highest surface within ~4 m behind the curtain top.
    // Basin centre ~2.4 m behind the curtain top, on the real surface (above the lip, so water runs downhill).
    let c: { z: number; y: number } | null = null;
    for (const q of prof) if (!c || Math.abs(q.z - (top[1] - 2.4)) < Math.abs(c.z - (top[1] - 2.4))) c = q;
    if (!c) c = { z: top[1] - 2.4, y: Math.max(top[0] + 0.4, lipY - 1) };
    const along = (z: number) => {
      let best = c.y;
      let dz = Infinity;
      for (const q of prof) if (Math.abs(q.z - z) < dz) { dz = Math.abs(q.z - z); best = q.y; }
      return best;
    };
    if (typeof window !== "undefined") (window as any).__farSrc = { c, top, prof: prof.filter((q) => q.z > top[1] - 6).map((q) => [q.z, +q.y.toFixed(2)]) };
    return { c, along };
  }, [x, lipY, top[0], top[1]]);
  const R = 1.45;
  const waterY = site.c.y + 0.06;
  const bed = useDisposable(() => basinDisc(R * 1.05, "#3a3526", "#4d4630"), []);
  const pool = useDisposable(() => basinDisc(R * 0.92, "#2f5f86", "#7fb2d2"), []);
  const spill = useDisposable(() => {
    const z0 = site.c.z + R * 0.75;
    const pts: [number, number, number][] = [[x, waterY, z0]];
    const n = 6;
    for (let i = 1; i <= n; i++) {
      const t = i / n;
      const z = z0 + (top[1] - z0) * t;
      const surf = site.along(z);
      const y = Math.min(waterY - t * 0.05, Math.max(surf + 0.18, waterY + (top[0] - waterY) * t * t));
      pts.push([x, y, z]);
    }
    pts.push([x, top[0] - 1.2, top[1] + 0.3]);
    return spillGeo(pts, 1.25);
  }, [site, waterY, top[0], top[1]]);
  const rim = useMemo(() => {
    const out: { p: [number, number, number]; s: [number, number, number]; r: number }[] = [];
    const N = 11;
    for (let i = 0; i < N; i++) {
      const a = (i / N) * Math.PI * 2 + 0.2;
      // Leave a narrow notch on the north (toward the fall) side for the spill.
      if (Math.abs(Math.atan2(Math.sin(a - Math.PI / 2), Math.cos(a - Math.PI / 2))) < 0.38) continue;
      const rr = R * (1.12 + 0.1 * Math.sin(i * 2.3));
      const px = x + Math.cos(a) * rr, pz = site.c.z + Math.sin(a) * rr;
      const sy = cliffSurfaceY(px, pz) ?? site.c.y;
      const need = Math.max(0.45, waterY + 0.28 - sy);
      const sc = 0.5 + 0.22 * Math.abs(Math.sin(i * 1.7));
      out.push({ p: [px, sy + need * 0.42, pz], s: [sc * 1.25, Math.max(sc * 0.7, need * 0.62), sc], r: a });
    }
    return out;
  }, [site, x]);
  return (
    <group>
      <mesh geometry={bed} position={[x, site.c.y + 0.03, site.c.z]}>
        <primitive object={creekBedMaterial()} attach="material" />
      </mesh>
      <mesh geometry={pool} position={[x, waterY, site.c.z]}>
        <primitive object={creekWaterMaterial()} attach="material" />
      </mesh>
      {rim.map((r, i) => (
        <mesh key={i} geometry={rockGeo(1, i % 4)} position={r.p} scale={r.s} rotation={[0, r.r, 0]} castShadow receiveShadow>
          {lamb(i % 2 ? "#a8875c" : "#8f6f48", { kind: "stone" })}
        </mesh>
      ))}
      <mesh geometry={spill}>
        <primitive object={fallMaterial()} attach="material" />
      </mesh>
    </group>
  );
}

/** A flat, slightly ragged disc with vertex colours (deep middle, lighter rim). */
function basinDisc(r: number, mid: string, rim: string) {
  const N = 24;
  const pos: number[] = [0, 0, 0];
  const col: number[] = [];
  const a = new THREE.Color(mid), b = new THREE.Color(rim);
  col.push(a.r, a.g, a.b);
  for (let i = 0; i < N; i++) {
    const t = (i / N) * Math.PI * 2;
    const rr = r * (1 + 0.08 * Math.sin(t * 3 + 0.4));
    pos.push(Math.cos(t) * rr, 0, Math.sin(t) * rr);
    col.push(b.r, b.g, b.b);
  }
  const idx: number[] = [];
  for (let i = 0; i < N; i++) idx.push(0, 1 + ((i + 1) % N), 1 + i);
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function Shelf() {
  const pads = [];
  for (let x = -200; x <= -70; x += 6) {
    const z = N_WALL - WALL_HALF - 1.8;
    const lift = canyonLift(x, z);
    const top = heightAt(x, z);
    const h = Math.max(0.4, lift);
    pads.push({ x, z, y: top - lift + h * 0.5, h });
  }
  return (
    <group>
      {pads.map((p, i) => (
        <group key={i} position={[p.x, heightAt(p.x, p.z) - 0.15, p.z]}>
          <mesh receiveShadow castShadow>
            <boxGeometry args={[6.2, 0.35, 2.8]} />
            {lamb("#6a5640", { kind: "stone" })}
          </mesh>
          <mesh position={[0, 1.6, -0.9]}>
            <boxGeometry args={[0.35, 3.2, 0.28]} />
            {lamb(i % 2 ? "#2a6a30" : "#3e8a42")}
          </mesh>
          <mesh position={[1.1, 2.2, -0.9]}>
            <boxGeometry args={[0.4, 0.16, 0.24]} />
            {lamb("#4aaa48")}
          </mesh>
        </group>
      ))}
    </group>
  );
}

function Life() {
  const bird = useRef<THREE.Group>(null);
  const flee = useRef<THREE.Group>(null);
  const home = useRef({ x: -150, z: RIVER_Z + 5 });
  const guard = useRef(0);
  useFrame(({ clock }, dt) => {
    const t = clock.elapsedTime;
    if (bird.current) {
      bird.current.position.set(-30 + Math.sin(t * 0.6) * 18, heightAt(-30, RIVER_Z) + 16 + Math.sin(t * 3) * 0.4, RIVER_Z);
    }
    if (flee.current) {
      const d = Math.hypot(live.x - home.current.x, live.z - home.current.z);
      if (d < 4) home.current.x += Math.sign(home.current.x - live.x) * dt * 4;
      flee.current.position.set(home.current.x, heightAt(home.current.x, home.current.z), home.current.z);
    }
    guard.current -= dt;
    if (guard.current <= 0 && canyonLift(live.x, live.z) > 8 && Math.abs(live.x) < 2.2 && live.z < N_WALL && live.z > S_WALL) {
      guard.current = 1.5;
      const g = useGame.getState();
      useGame.setState({ hp: Math.max(1, (g.hp ?? 4) - 1) });
      live.banner = "Something on the bridge snaps at you.";
    }
  });
  const y = heightAt(-150, RIVER_Z + 5);
  return (
    <group>
      <group ref={bird}>
        <mesh>
          <boxGeometry args={[0.7, 0.08, 0.28]} />
          {lamb("#d8e4ee")}
        </mesh>
      </group>
      <group ref={flee} position={[-150, y, RIVER_Z + 5]}>
        <mesh position={[0, 0.25, 0]}>
          <boxGeometry args={[0.35, 0.22, 0.55]} />
          {lamb("#c4a060")}
        </mesh>
      </group>
      <mesh position={[12, heightAt(12, RIVER_Z) + 0.3, RIVER_Z + 4]}>
        <boxGeometry args={[0.8, 0.28, 1.1]} />
        {lamb("#4a6a38")}
      </mesh>
    </group>
  );
}

export function stepCanyon(talk: boolean) {
  if (!talk || live.bazaar) return false;
  if (Math.hypot(live.x - 10, live.z - (S_WALL - 24)) < 2.3) {
    live.banner = "The old bridge hasn't been crossed safely in years.";
    return true;
  }
  return false;
}

export function Canyon() {
  const step = useRef(0);
  const on = useRef(-1);
  const slab = useRef<THREE.Mesh>(null);
  const rock = useRef<THREE.Mesh>(null);
  const got = useRef(false);
  const gotCave = useRef(false);
  const saw = useRef(false);
  useFrame(() => {
    const q = useGame.getState().quests;
    const up = Boolean(q?.canyonSlab);
    if (slab.current) slab.current.position.y = heightAt(-40, RIVER_Z) + (up ? 0.35 : -1.2);
    if (rock.current) rock.current.visible = !up;
    if (!saw.current && live.z < S_WALL - 10 && Math.abs(live.x) < 8) {
      saw.current = true;
      if (!q?.sawCanyonFar) {
        useGame.getState().setQuest("sawCanyonFar", 1);
        live.banner = "The far side of the gorge.";
        live.objective = "The bridge brought you somewhere greener.";
        sfx.chime();
      }
    }
    if (!gotCave.current && Math.hypot(live.x + 240, live.z - (N_WALL - WALL_HALF)) < 2.2 && !q?.canyonGem) {
      gotCave.current = true;
      useGame.getState().setQuest("canyonGem", 1);
      payOnce("canyon#1", 16);
      live.banner = "Behind the waterfall.";
      sfx.chime();
    }
    if (!got.current && Math.hypot(live.x - 14, live.z - RIVER_Z) < 1.6 && !q?.canyonUnder) {
      got.current = true;
      useGame.getState().setQuest("canyonUnder", 1);
      payOnce("canyon#2", 18);
      live.banner = "Under the old arches.";
      sfx.chime();
    }
    let plate = -1;
    if (Math.hypot(live.x + 78, live.z - (RIVER_Z + 5)) < 1.2) plate = 0;
    if (Math.hypot(live.x + 70, live.z - (RIVER_Z + 5)) < 1.2) plate = 1;
    if (Math.hypot(live.x + 62, live.z - (RIVER_Z + 5)) < 1.2) plate = 2;
    if (plate !== on.current) {
      on.current = plate;
      if (plate >= 0) {
        step.current = plate === step.current ? step.current + 1 : plate === 0 ? 1 : 0;
        if (step.current >= 3 && !useGame.getState().quests?.canyonSlab) {
          useGame.getState().setQuest("canyonSlab", 1);
          live.banner = "One, then two, then three. A slab rises in the river.";
          sfx.chime();
        }
      }
    }
  });
  return (
    <group>
      <Cliffs />
      {/* Run 140 (iPad): bridge slabs, ledge pads, cacti, far-side pines and lookout are ~200 little static meshes; bake them. */}
      <StaticMerge>
        <Bridge />
        <Shelf />
        <FarSide />
        <NearSide />
        <Lookout />
      </StaticMerge>
      <River />
      <Falls />
      <Life />
      <mesh ref={slab} position={[-40, heightAt(-40, RIVER_Z) - 1.2, RIVER_Z]} receiveShadow>
        <boxGeometry args={[3.2, 0.4, 4.4]} />
        {lamb("#8a7b68", { kind: "stone" })}
      </mesh>
      <mesh geometry={rockGeo(2.1)} ref={rock} position={[170, heightAt(170, S_WALL) + 1.3, S_WALL]} castShadow>
        {lamb("#715a3d", { kind: "stone" })}
      </mesh>
      {[-78, -70, -62].map((x, i) => (
        <group key={x} position={[x, heightAt(x, RIVER_Z + 5), RIVER_Z + 5]}>
          <mesh position={[0, 0.35, 0]}>
            <boxGeometry args={[1.1, 0.7, 1.1]} />
            {lamb("#6a5a48", { kind: "stone" })}
          </mesh>
          {Array.from({ length: i + 1 }, (_, k) => (
            <mesh key={k} position={[(k - i / 2) * 0.28, 0.85, 0]}>
              <boxGeometry args={[0.22, 0.22, 0.22]} />
              {lamb("#c4a060")}
            </mesh>
          ))}
        </group>
      ))}
      {/* Run 117: the fallen trunk the south trail crosses the river on. */}
      <group position={[NOTCH_X, (heightAt(NOTCH_X, RIVER_Z - 5) + heightAt(NOTCH_X, RIVER_Z + 5)) / 2 + 0.2, RIVER_Z]} rotation={[Math.PI / 2 - Math.atan((heightAt(NOTCH_X, RIVER_Z + 5) - heightAt(NOTCH_X, RIVER_Z - 5)) / 10), 0, 0.04]}>
        <mesh castShadow receiveShadow>
          <cylinderGeometry args={[0.48, 0.58, 10.5, 8]} />
          {lamb("#5a4632")}
        </mesh>
        <mesh position={[0.2, 4.6, 0.3]} rotation={[0, 0, 0.6]}>
          <cylinderGeometry args={[0.12, 0.18, 1.6, 5]} />
          {lamb("#4e3c2a")}
        </mesh>
      </group>
      <mesh position={[14, heightAt(14, RIVER_Z) + 0.35, RIVER_Z]}>
        <boxGeometry args={[0.7, 0.7, 0.7]} />
        {lamb("#e8d48a")}
      </mesh>
      <mesh position={[-2, heightAt(-2, S_WALL - 26) + 16, S_WALL - 26]} castShadow>
        <boxGeometry args={[14, 32, 5]} />
        {lamb("#6a5644", { kind: "stone" })}
      </mesh>
    </group>
  );
}

function Lookout() {
  const x = 48;
  const z = N_WALL + 12;
  const lift = canyonLift(x, z);
  const top = heightAt(x, z);
  const h = Math.max(1, lift);
  return (
    <mesh position={[x, top - lift + h * 0.5, z]} castShadow receiveShadow>
      <boxGeometry args={[7, h, 7]} />
      {lamb("#7a6248", { kind: "stone" })}
    </mesh>
  );
}

function NearSide() {
  const z = N_WALL + 16;
  const y = heightAt(0, z);
  return (
    <group position={[0, y, z]}>
      {[-18, -8, 24, 36].map((x) => (
        <mesh geometry={rockGeo(0.8)} key={x} position={[x, 0.6, 2]} castShadow>
          {lamb("#8a7058", { kind: "stone" })}
        </mesh>
      ))}
    </group>
  );
}

function FarSide() {
  const z = S_WALL - 22;
  const y = heightAt(6, z);
  return (
    <group position={[6, y, z]}>
      {[0, 1, 2, 3, 4].map((i) => (
        <group key={i} position={[Math.sin(i) * 7, 0, -4 - (i % 3)]}>
          <mesh position={[0, 1.5, 0]} castShadow>
            <boxGeometry args={[0.4, 3, 0.4]} />
            {lamb("#4a3428", { kind: "wood" })}
          </mesh>
          <mesh position={[0, 3.4, 0]} castShadow>
            <coneGeometry args={[1.7, 3, 6]} />
            {lamb("#1c6a38")}
          </mesh>
        </group>
      ))}
      {[0, 1, 2, 3].map((i) => (
        <mesh key={i} position={[2 + i * 0.6, 0.25, 2]}>
          <coneGeometry args={[0.14, 0.35, 5]} />
          {lamb(i % 2 ? "#70a0e0" : "#f0d060")}
        </mesh>
      ))}
      <mesh position={[4, 1.1, -2]} castShadow>
        <boxGeometry args={[0.45, 0.9, 0.3]} />
        {lamb("#3a5a48")}
      </mesh>
      <mesh position={[4, 1.75, -2]}>
        <boxGeometry args={[0.32, 0.32, 0.28]} />
        {lamb("#e0b090")}
      </mesh>
      <mesh position={[4, 1.2, 3]} castShadow>
        <boxGeometry args={[0.8, 2.4, 0.5]} />
        {lamb("#d8d0c4", { kind: "stone" })}
      </mesh>
      <mesh position={[4, 2.1, 3.2]}>
        <boxGeometry args={[0.45, 0.3, 0.08]} />
        {lamb("#c4a060")}
      </mesh>
    </group>
  );
}
