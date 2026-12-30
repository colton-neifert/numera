import { rockDetailMaterial, smoothByPosition, subdivideRock, rockGeo, fieldRockMaterial } from "./rockMat";
import { payOnce } from "./discovery";
import { useLayoutEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { fieldHeight, heightAt, gorgeSlabDeckY, gorgeRiverY } from "./field";
import { live } from "./live";
import { lamb } from "./mats";
import { registerWaterRibbon } from "./lush/waterRuns";
import { useGame } from "../store";
import { sfx } from "../audio";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { rockWallGeo, type FacetPaint, type WallRow } from "./rockWall";
import { CLEFT_X, DECK, NOTCH_X, N_WALL, RIVER_Z, S_WALL, WALL_HALF, canyonLift } from "./canyonData";
import { useDisposable } from "./useDisposable";
import { VolumeFall, FAR_CLIFF_FALL } from "./waterArt";
import { creekBedMaterial, creekWaterMaterial, creekFoamMaterial } from "./fallsMesh";
import { gorgeWaterHalf } from "./canyonRiver";
import { gorgeRiverMaterial } from "./gorgeRiverMaterial";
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
const C_ROCK = new THREE.Color("#77706a");
const C_ROCK2 = new THREE.Color("#5f564c");
const C_BAND = new THREE.Color("#6b6258");

/** Gorge walls: steep faceted cliffs with a grassy lip and banded strata, instead of stacked boxes. */
/** The built canyon wall, so the far-cliff source can sit on its real (subdivided, jittered) surface. */
let cliffGeoNow: THREE.BufferGeometry | null = null;
function surfAt(g: THREE.BufferGeometry, x: number, z: number): number | null {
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
function cliffSurfaceY(x: number, z: number): number | null {
  return cliffGeoNow ? surfAt(cliffGeoNow, x, z) : null;
}
// QA shots stand the hero on the real crest rock.
if (typeof window !== "undefined") (window as unknown as { __cliffSurfaceY?: typeof cliffSurfaceY }).__cliffSurfaceY = cliffSurfaceY;

/**
 * Run 376: the far fall's source is a little mountain creek CARVED into the canyon crest itself (same mesh, same
 * paint and crack shader): a seep high on the tilted crest, a shallow winding channel down the slope, and a
 * worn notch at the real edge where it pours into the curtain. Only this patch of the wall is refined, and the carve
 * fades to zero well inside it so the seam to the coarse wall stays exact.
 */
type FarCreek = { pts: { x: number; z: number; hw: number }[]; floor: number[]; lip: { x: number; z: number } };
let farCreek: FarCreek | null = null;
const sstep = (a: number, b: number, v: number) => {
  const k = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return k * k * (3 - 2 * k);
};
function farCreekPath(lipZ: number) {
  const fx = FAR_CLIFF_FALL.x;
  const ctl: [number, number, number][] = [
    [fx - 5.6, lipZ - 5.5, 0.62],
    [fx - 4.5, lipZ - 4.75, 0.78],
    [fx - 3.3, lipZ - 4.1, 0.66],
    [fx - 2.4, lipZ - 3.2, 0.9],
    [fx - 1.2, lipZ - 2.3, 0.76],
    [fx - 0.6, lipZ - 1.3, 1.0],
    [fx - 0.05, lipZ - 0.6, 1.8],
    [fx + 0.1, lipZ + 0.05, 2.7],
  ];

  const curve = new THREE.CatmullRomCurve3(ctl.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, "centripetal");
  const len = curve.getLength();
  const n = Math.ceil(len / 0.25);
  const pts: { x: number; z: number; hw: number }[] = [];
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    const p = curve.getPointAt(u);
    const f = u * (ctl.length - 1), k = Math.min(ctl.length - 2, Math.floor(f));
    const hw = ctl[k]![2] + (ctl[k + 1]![2] - ctl[k]![2]) * (f - k);
    pts.push({ x: p.x, z: p.z, hw });
  }
  return pts;
}
function nearestOnPath(pts: FarCreek["pts"], x: number, z: number) {
  let best = 0, bd = Infinity;
  for (let i = 0; i < pts.length; i++) {
    const d = (pts[i]!.x - x) ** 2 + (pts[i]!.z - z) ** 2;
    if (d < bd) { bd = d; best = i; }
  }
  return { i: best, d: Math.sqrt(bd) };
}
function carveFarCreek(geo: THREE.BufferGeometry) {
  const fx = FAR_CLIFF_FALL.x;
  // The crest edge just behind the curtain on the uncarved rock: walk toward the fall while the top stays level.
  const ref = surfAt(geo, fx, -262.2) ?? 44.5;
  let lipZ = -260;
  for (let z = -262.2; z < FAR_CLIFF_FALL.z; z += 0.1) {
    const a = surfAt(geo, fx, z);
    if (a == null || a < ref - 0.35) break;
    lipZ = z;
  }
  const pts = farCreekPath(lipZ);
  // A bed that only ever runs downhill: the crest under the centre line less a little, as a running minimum.
  const floor: number[] = [];
  let run = Infinity;
  for (const p of pts) {
    const o = surfAt(geo, p.x, p.z) ?? ref;
    run = Math.min(run, o - 0.4);
    floor.push(run);
  }
  for (let k = 0; k < 3; k++) for (let i = 1; i < floor.length - 1; i++) floor[i] = Math.min(floor[i - 1]!, (floor[i - 1]! + floor[i]! + floor[i + 1]!) / 3);
  // Never cut below the shelf the curtain hangs from, so the bed pours onto the curtain top instead of exposing it.
  let shelf = -Infinity;
  {
    let prev: number | null = null;
    for (let z = N_WALL - 1; z <= FAR_CLIFF_FALL.z; z += 0.25) {
      const y = surfAt(geo, fx, z);
      if (y == null) continue;
      if (prev != null && prev - y > 1.5) { shelf = prev; break; }
      prev = y;
    }
  }
  for (let i = 0; i < floor.length; i++) floor[i] = Math.max(floor[i]!, shelf - 0.12);
  const head = pts[0]!;
  const C0 = { x: (head.x + fx) / 2, z: (head.z + lipZ) / 2 };
  farCreek = { pts, floor, lip: { x: fx, z: lipZ } };
  const P = Array.from(geo.getAttribute("position").array as Float32Array);
  const C = Array.from(geo.getAttribute("color").array as Float32Array);
  const oP: number[] = [], oC: number[] = [];
  const near = (t0: number) => {
    let top = -Infinity, close = false;
    for (let k = 0; k < 3; k++) {
      top = Math.max(top, P[t0 + k * 3 + 1]!);
      if (Math.hypot(P[t0 + k * 3]! - C0.x, P[t0 + k * 3 + 2]! - C0.z) < 12) close = true;
    }
    return close && top > ref - 6;
  };
  const split = (p: number[], c: number[], lv: number) => {
    if (lv === 0) { oP.push(...p); oC.push(...c); return; }
    const m = (A: number[], i: number, j: number) => [0, 1, 2].map((k) => (A[i * 3 + k]! + A[j * 3 + k]!) / 2);
    const v = (A: number[], i: number) => A.slice(i * 3, i * 3 + 3);
    const sub = (A: number[]) => {
      const a = v(A, 0), b = v(A, 1), cc = v(A, 2), ab = m(A, 0, 1), bc = m(A, 1, 2), ca = m(A, 2, 0);
      return [[a, ab, ca], [ab, b, bc], [ca, bc, cc], [ab, bc, ca]].map((q) => q.flat());
    };
    const ps = sub(p), cs = sub(c);
    for (let q = 0; q < 4; q++) split(ps[q]!, cs[q]!, lv - 1);
  };
  for (let t0 = 0; t0 < P.length; t0 += 9) {
    const p = P.slice(t0, t0 + 9), c = C.slice(t0, t0 + 9);
    if (near(t0)) split(p, c, 4);
    else { oP.push(...p); oC.push(...c); }
  }
  for (let i = 0; i < oP.length; i += 3) {
    const x = oP[i]!, y = oP[i + 1]!, z = oP[i + 2]!;
    if (Math.hypot(x - C0.x, z - C0.z) > 8.5 || y < ref - 4) continue;
    const q = nearestOnPath(pts, x, z);
    const w = pts[q.i]!;
    const nn = q.d / (w.hw * (1 + 0.12 * Math.sin(q.i * 0.9 + x)));
    let cut = 0;
    if (nn < 1.6) {
      const target = floor[q.i]! + 0.34 * nn * nn;
      if (target < y) cut = (y - target) * sstep(1.6, 1.2, nn);
    }
    cut = Math.min(1.7, Math.max(0, cut));
    if (cut > 0.005) oP[i + 1] = y - cut;
    // Wet, darker rock in and along the channel, painted into the same mesh; ragged edge so it is not a stripe.
    const nw = nn * (1 + 0.24 * Math.sin(z * 2.3 + x * 1.1) + 0.14 * Math.sin(x * 3.7 + 0.6) + 0.1 * Math.sin(z * 5.1));
    const wetK = sstep(1.7, 0.45, nw) * (0.55 + 0.45 * sstep(0.2, 1.0, 1 - nw * 0.5));
    if (wetK > 0.01) {
      const k = Math.min(0.72, wetK * 0.74);
      oC[i] = oC[i]! + (0.2 - oC[i]!) * k;
      oC[i + 1] = oC[i + 1]! + (0.15 - oC[i + 1]!) * k;
      oC[i + 2] = oC[i + 2]! + (0.115 - oC[i + 2]!) * k;
    }
  }
  geo.dispose();
  const out = new THREE.BufferGeometry();
  out.setAttribute("position", new THREE.Float32BufferAttribute(oP, 3));
  out.setAttribute("color", new THREE.Float32BufferAttribute(oC, 3));
  return out;
}

function Cliffs() {
  const geo = useDisposable(() => {
    const paint: FacetPaint = ({ ny, rel, rnd, out }) => {
      if (ny > 0.8 && rel > 20) out.copy(C_TOP).lerp(C_ROCK, rnd * 0.2);
      else if (rnd < 0.55) out.copy(C_ROCK).lerp(C_BAND, rnd * 0.8);
      else out.copy(C_ROCK2).lerp(C_ROCK, rnd * 0.7);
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
    const out = smoothByPosition(carveFarCreek(subdivideRock(merged, { amp: 2.8, freq: 0.045, ground: heightAt })), 38); // Run 177 CLIFF_SOLID; run 376 crest creek
    cliffGeoNow = out;
    return out;
  }, []);
  useLayoutEffect(() => () => geo.dispose(), [geo]);
  return (
    <mesh geometry={geo} receiveShadow castShadow={live.quality === "high"}>
      <primitive object={rockDetailMaterial(0.06, 1.4, { natural228: true })} attach="material" />
    </mesh>
  );
}

/**
 * Run 140: the gorge river's surface at x. It used to be one flat height taken at x = 0, which is the bridge deck
 * (canyonLift +13 m), so the whole river floated ~12 m over the gorge floor. Now it follows the floor: a hand over the
 * lowest ground across the channel (the floor slopes across it in places), skipping the deck's footprint.
 */
export function riverY(x: number, _w = 4.2) {
  // NUM-172: the carved river has one level surface per x (gorgeRiverY); the old lowest-ground rule would now
  // read the bottom of the carved bed.
  return gorgeRiverY(x);
}

/**
 * NUM-172: the river ribbon follows the carved channel: rows across from one bank to the other, edges just past
 * the water line where the bed meets the surface, aEdge 0 mid-stream rising to 1 at the banks (soft, see-through
 * edges), and aFlow = downstream direction so the water shader drifts along the river.
 */
function waterStrip(x0: number, x1: number, z: number, _w: number) {
  const step = 0.75;
  const nx = Math.ceil((x1 - x0) / step);
  const rows = [-1.04, -0.9, -0.7, -0.45, -0.2, 0, 0.2, 0.45, 0.7, 0.9, 1.04];
  const edges = [1, 0.82, 0.5, 0.22, 0.05, 0, 0.05, 0.22, 0.5, 0.82, 1];
  const pos: number[] = [];
  const edge: number[] = [];
  const flow: number[] = [];
  const endA: number[] = [];
  const joinA: number[] = [];
  const bankPos: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= nx; i++) {
    const x = x0 + ((x1 - x0) * i) / nx;
    const y = gorgeRiverY(x) + 0.02;
    const dir = x < 0 ? 1 : -1;
    // 0 along the reach, rising to 1 at the rounded end pools so the tip melts into the bed.
    const dEnd = Math.min(x - x0, x1 - x);
    const tip = 1 - Math.max(0, Math.min(1, dEnd / 2.2));
    for (let r = 0; r < rows.length; r++) {
      const k = rows[r]!;
      const half = gorgeWaterHalf(x, RIVER_Z + (k < 0 ? -1 : 1));
      bankPos.push(x, y, z + k * half);
      // NUM-172: draw one continuous surface through the Oakstead crossing. The shader keeps only the union
      // of the two channels, avoiding angular gaps and depth conflicts between the overlapping ribbons.
      const extend = x0 === 20 ? Math.max(0, Math.min(1, (x - 53) / 2, (76 - x) / 2)) : 0;
      const drawnHalf = half + (9.6 / 1.04 - half) * extend;
      pos.push(x, y, z + k * drawnHalf);
      joinA.push(half, extend);
      edge.push(edges[r]!);
      flow.push(dir);
      endA.push(tip * tip);
    }
  }
  const R = rows.length;
  for (let i = 0; i < nx; i++) {
    for (let r = 0; r < R - 1; r++) {
      const a = i * R + r;
      const b = a + 1;
      const c = a + R;
      const d = c + 1;
      idx.push(a, b, c, b, d, c); // counterclockwise when viewed from above
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("aEdge", new THREE.Float32BufferAttribute(edge, 1));
  g.setAttribute("aFlow", new THREE.Float32BufferAttribute(flow, 1));
  g.setAttribute("aEnd", new THREE.Float32BufferAttribute(endA, 1));
  g.setAttribute("aJoin", new THREE.Float32BufferAttribute(joinA, 2));
  g.setIndex(idx);
  g.computeBoundingBox();
  g.computeBoundingSphere();
  return { g, x: 0, z: 0, bankPos: new Float32Array(bankPos) };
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
    l.forEach((s, i) => s.g.index && registerWaterRibbon(`canyonRiver${i}`, s.bankPos, s.g.index.array, s.x, 0, s.z));
    return l;
  }, []);
  return (
    <group>
      {strips.map((s, i) => (
        <mesh key={i} geometry={s.g} position={[s.x, 0, s.z]} material={gorgeRiverMaterial()} />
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
  // Curtain top, with the current lean, sits this far in z from VolumeFall's origin.
  const curtainTopZ = outer.z + 0.28 - (outerH / 2) * Math.sin(0.175);
  const wornLipZ = farCreek?.lip.z ?? lip?.z ?? outer.z;
  // Shift the whole curtain so that top starts at the worn lip, under the pouring creek.
  const fallZ = outer.z + (wornLipZ + 0.2 - curtainTopZ);
  return (
    <group>
      {/* Improved inner-gorge fall (was a flat 12 m water plane). */}
      <VolumeFall x={x} y={yFoot} z={z} yaw={Math.PI} h={innerH} fallW={4.2} pool={3.4} poolZ={Math.abs(RIVER_Z - z)} sourceD={2.2} />
      {/* Keep the little glint at the old hollow so anything that hunted it still finds it. */}
      <mesh position={[x, yFoot + 0.45, N_WALL - WALL_HALF + 0.2]}>
        <octahedronGeometry args={[0.4, 0]} />
        {lamb("#7ec8e8", { emissive: "#9ad8f0", emit: 0.5 })}
      </mesh>
      <FarCliffSource x={outer.x} lipY={lipY} lipZ={outer.z} />
      <VolumeFall x={outer.x} y={outerY} z={fallZ} yaw={outer.yaw} h={outerH} fallW={outer.fallW} pool={0} poolZ={1.4} source={false} lipFoam={false} lean={0.175} />
    </group>
  );
}

function FarCliffSource(_p: { x: number; lipY: number; lipZ: number }) {
  // The creek bed is carved into the crest rock by Cliffs(); this only adds the water in them,
  // white water down the steep bits, and the pour over the worn edge into the curtain.
  const F = farCreek;
  const creek = useDisposable(() => {
    if (!F) return { bed: new THREE.BufferGeometry(), water: new THREE.BufferGeometry(), foam: new THREE.BufferGeometry() };
    const S = F.pts;
    const blue = new THREE.Color("#3a7ba3"), pale = new THREE.Color("#8cc3d2"), deepC = new THREE.Color("#2a5c7e"), tmp = new THREE.Color();
    const OFF = [-1, -0.85, -0.7, -0.55, -0.4, -0.2, 0, 0.2, 0.4, 0.55, 0.7, 0.85, 1];
    const wp: number[] = [], wc: number[] = [], fp: number[] = [], fc: number[] = [], wi: number[] = [], fi: number[] = [];
    const rows: { x: number; z: number; nx: number; nz: number; hw: number; wl: number; slope: number }[] = [];
    for (let i = 0; i < S.length; i++) {
      const a = S[Math.max(0, i - 1)]!, b = S[Math.min(S.length - 1, i + 1)]!;
      const tx = b.x - a.x, tz = b.z - a.z, tl = Math.hypot(tx, tz) || 1;
      const p = S[i]!;
      rows.push({ x: p.x, z: p.z, nx: -tz / tl, nz: tx / tl, hw: p.hw, wl: F.floor[i]! + 0.25, slope: 0 });
    }
    for (let i = 0; i < rows.length; i++) {
      const a = rows[Math.max(0, i - 2)]!, b = rows[Math.min(rows.length - 1, i + 2)]!;
      rows[i]!.slope = (a.wl - b.wl) / (Math.hypot(b.x - a.x, b.z - a.z) || 1);
    }
    // A short drape over the worn edge so the water itself goes over, into the curtain just below.
    {
      const last = rows[rows.length - 1]!;
      for (let k = 1; k <= 2; k++) {
        const z = last.z + 0.16 * k;
        const x = last.x + 0.02 * k;
        const g = cliffSurfaceY(x, z);
        const wl = Math.min(last.wl - 0.05 * k, (g ?? last.wl) + 0.03);
        rows.push({ x, z, nx: last.nx, nz: last.nz, hw: Math.min(last.hw, 1.2), wl, slope: 0.4 });
      }
    }
    const NR = rows.length;
    const alongDist: number[] = [0];
    for (let i = 1; i < NR; i++) {
      const a = rows[i - 1]!, b = rows[i]!;
      alongDist.push(alongDist[i - 1]! + Math.hypot(b.x - a.x, b.z - a.z));
    }
    const alongTotal = alongDist[NR - 1] ?? 1;
    const bp: number[] = [], bcol: number[] = [];
    const wetA = new THREE.Color("#2c2118"), wetB = new THREE.Color("#52402b");
    rows.forEach((r, i) => {
      // Narrow seep at the head, sitting in the channel; full width after a few metres. Edge wanders row to row.
      const head = 0.28 + 0.72 * sstep(1, 12, i);
      const wob = (side: number) => 1 + 0.16 * Math.sin(i * 0.55 + side * 2.1) + 0.1 * Math.sin(i * 1.37 + side * 5.3) + (hashN(i * 3 + (side > 0 ? 1 : 2)) - 0.5) * 0.14;
      const along = alongDist[i]!;
      const toEnd = alongTotal - along;
      for (const o of OFF) {
        const e = Math.abs(o);
        const half = Math.min(r.hw, 1.22) * 1.02 * head * wob(o);
        const vx = r.x + r.nx * half * o, vz = r.z + r.nz * half * o;
        // Drape on the carved rock so the water follows the bed instead of lying flat across triangles.
        const g = cliffSurfaceY(vx, vz) ?? r.wl;
        // Keep a level surface in the channel so hollows in the carved bed don't punch dark holes.
        const wy = Math.max(r.wl, g + 0.02) + 0.03 * (1 - e * e);
        wp.push(vx, wy, vz);
        const depth = Math.min(1, (1 - e * e) * 1.1);
        tmp.copy(blue).lerp(pale, depth * 0.45).lerp(deepC, Math.max(0, depth - 0.4) * 0.8);
        const edge = e > 0.8 ? Math.max(0, (1 - e) / 0.2) : 1;
        wc.push(tmp.r, tmp.g, tmp.b, 0.96 * edge);
        const streak = hashN(i * 7 + Math.round(o * 4) * 31) * 0.65 + 0.35 * (0.5 + 0.5 * Math.sin(i * 0.7 + o * 5));
        // Foam only where the water is actually rough: a little patchy white at the seep, and broken
        // whitewater in the last metre before and over the lip. No rim around the banks.
        const headFoam = along < 0.85 ? (1 - e * e) * 0.32 * Math.max(0, streak - 0.4) * (1 - along / 0.85) : 0;
        const lipFoam = toEnd < 1.1 ? Math.min(1, (1.1 - toEnd) / 0.45) * (0.35 + 0.55 * Math.max(0, streak - 0.12)) * (1 - e * e * 0.55) : 0;
        const fa = Math.min(0.85, Math.max(headFoam, lipFoam));
        {
          // darker wet rock under and just beside the water, soft ragged edge, draped on the same surface
          const bh = r.hw * (1.5 + 0.2 * Math.sin(i * 0.43 + o * 3)) * Math.max(0.55, head) * (1 + 0.12 * Math.sin(i * 0.9 + o * 7));
          const bx = r.x + r.nx * bh * o, bz = r.z + r.nz * bh * o;
          bp.push(bx, (cliffSurfaceY(bx, bz) ?? r.wl) + 0.03, bz);
          tmp.copy(wetA).lerp(wetB, Math.min(1, e * e * 1.2));
          bcol.push(tmp.r, tmp.g, tmp.b, 0.86 * sstep(0, 6, i) * (e > 0.6 ? Math.max(0, (1 - e) / 0.4) ** 0.8 : 1));
        }
        fp.push(vx, wy + 0.025, vz);
        fc.push(1, 1, 1, fa * (e > 0.95 ? (1 - e) / 0.05 : 1));
      }
    });
    const W = OFF.length;
    for (let i = 0; i < rows.length - 1; i++)
      for (let k = 0; k < W - 1; k++) {
        const q = i * W + k;
        wi.push(q, q + W, q + 1, q + 1, q + W, q + W + 1);
        fi.push(q, q + W, q + 1, q + 1, q + W, q + W + 1);
      }
    const mk = (p: number[], c: number[], idx: number[]) => {
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
      g.setAttribute("color", new THREE.Float32BufferAttribute(c, 4));
      g.setIndex(idx);
      g.computeVertexNormals();
      return g;
    };
    return { bed: mk(bp, bcol, wi), water: mk(wp, wc, wi), foam: mk(fp, fc, fi), lipWl: wp[((rows.length - 1) * OFF.length + (OFF.length >> 1)) * 3 + 1]! };
  }, [F]);
  if (!F) return null;
  return (
    <group>
      <mesh geometry={creek.bed} renderOrder={1}>
        <primitive object={creekBedMaterial()} attach="material" />
      </mesh>
      <mesh geometry={creek.water} renderOrder={2}>
        <primitive object={creekWaterMaterial()} attach="material" />
      </mesh>
      <mesh geometry={creek.foam} renderOrder={3}>
        <primitive object={creekFoamMaterial()} attach="material" />
      </mesh>
    </group>
  );
}
function hashN(n: number) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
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
          {/* Run 419: the bright green post and block that stood on every pad were placeholder art; removed. */}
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

export type BankRockSpot = {
  x: number; z: number; r: number; variant: number;
  lift: number; rotation: [number, number, number]; scale: [number, number, number];
};
let bankRockCache: BankRockSpot[] | null = null;

/** Shared positions and sizes of every bank boulder, including the smaller rocks beside the larger ones. */
export function bankRockSpots(): readonly BankRockSpot[] {
  if (bankRockCache) return bankRockCache;
  const out: BankRockSpot[] = [];
  // Rock geometry is flattened somewhat; include its largest horizontal extent.
  const radius = (variant: number, scale: [number, number, number], rotation: [number, number, number]) => {
    const g = rockGeo(1, variant);
    const p = g.getAttribute("position");
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(...rotation));
    const m = new THREE.Matrix4().compose(new THREE.Vector3(), q, new THREE.Vector3(...scale));
    const v = new THREE.Vector3();
    let r = 0;
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).applyMatrix4(m);
      r = Math.max(r, Math.hypot(v.x, v.z));
    }
    return r;
  };
  let n = 0;
  for (const [wall, seed] of [[N_WALL, 3], [S_WALL, 17]] as const) {
    for (let x = -395; x <= 395; x += 7) {
      n++;
      const r1 = hashN(n * 1.7 + seed), r2 = hashN(n * 3.1 + seed * 2), r3 = hashN(n * 5.3 + seed * 3), r4 = hashN(n * 7.9 + seed);
      if (r1 < 0.3) continue;
      const px = x + (r2 - 0.5) * 6;
      const pz = wall + (r3 - 0.5) * 18;
      if (Math.hypot(px - 87, pz + 280) < 26) continue; // ranch stays open
      if (Math.abs(px) < 9) continue; // bridge
      const s = 0.9 + r4 * r4 * 2.4;
      const rotation: [number, number, number] = [(r3 - 0.5) * 0.3, r1 * Math.PI * 2, (r4 - 0.5) * 0.3];
      const scale: [number, number, number] = [s * (1 + r3 * 0.3), s * (0.7 + r1 * 0.3), s];
      const variant = Math.floor(r2 * 6);
      out.push({ x: px, z: pz, r: radius(variant, scale, rotation), variant, lift: s * 0.25, rotation, scale });
      if (r4 > 0.72) {
        const s2 = s * 0.55;
        const ox = px + (r1 - 0.5) * s * 2.2, oz = pz + (r2 - 0.5) * s * 2.2;
        const scale2: [number, number, number] = [s2, s2 * 0.75, s2];
        const variant2 = Math.floor(r3 * 6);
        out.push({ x: ox, z: oz, r: radius(variant2, scale2, rotation), variant: variant2, lift: s2 * 0.2, rotation, scale: scale2 });
      }
    }
  }
  bankRockCache = out;
  return out;
}

/** Run 505 NO_CANYON_WALLS (Kal t1432u): rounded boulders and small rock heaps scattered along the low banks that
 * replace the tall canyon walls. One merged draw; kept off the ranch, the bridge and the old gaps. */
function BankRocks() {
  const geo = useDisposable(() => {
    const parts: THREE.BufferGeometry[] = [];
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    for (const rock of bankRockSpots()) {
      const g = rockGeo(1, rock.variant).clone();
      e.set(...rock.rotation);
      q.setFromEuler(e);
      m.compose(new THREE.Vector3(rock.x, heightAt(rock.x, rock.z) + rock.lift, rock.z), q, new THREE.Vector3(...rock.scale));
      g.applyMatrix4(m);
      for (const k of Object.keys(g.attributes)) if (k !== "position" && k !== "normal") g.deleteAttribute(k);
      parts.push(g);
    }
    const merged = mergeGeometries(parts, false)!;
    parts.forEach((g) => g.dispose());
    return merged;
  }, []);
  return (
    <mesh geometry={geo} castShadow receiveShadow>
      <primitive object={fieldRockMaterial("#9a8068")} attach="material" />
    </mesh>
  );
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
    if (slab.current) slab.current.position.y = up ? gorgeSlabDeckY() - 0.2 : heightAt(-40, RIVER_Z) - 1.2;
    if (rock.current) rock.current.visible = !up;
    if (!saw.current && live.z < S_WALL - 10 && Math.abs(live.x) < 8) {
      saw.current = true;
      if (!q?.sawCanyonFar) {
        useGame.getState().setQuest("sawCanyonFar", 1);
        live.banner = "The far side of the gorge.";
        live.objective = "The bridge brought you somewhere greener.";
        sfx.secretFound();
      }
    }
    if (!gotCave.current && Math.hypot(live.x + 240, live.z - (N_WALL - WALL_HALF)) < 2.2 && !q?.canyonGem) {
      gotCave.current = true;
      useGame.getState().setQuest("canyonGem", 1);
      payOnce("canyon#1", 16);
      live.banner = "Behind the waterfall.";
      sfx.secretFound();
    }
    if (!got.current && Math.hypot(live.x - 14, live.z - RIVER_Z) < 1.6 && !q?.canyonUnder) {
      got.current = true;
      useGame.getState().setQuest("canyonUnder", 1);
      payOnce("canyon#2", 18);
      live.banner = "Under the old arches.";
      sfx.secretFound();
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
          sfx.secretFound();
        }
      }
    }
  });
  return (
    <group>
      {/* Run 505 NO_CANYON_WALLS (Kal t1432u): the tall flat canyon cliff walls (Cliffs), their waterfalls, the wall
          shelf pads and the lookout block are gone. Low rolling banks (canyonBankLift in the terrain) and scattered
          rounded boulders take their place. */}
      <BankRocks />
      {/* Run 140 (iPad): bridge slabs, ledge pads, cacti, far-side pines and lookout are ~200 little static meshes; bake them. */}
      <StaticMerge>
        <Bridge />
        <FarSide />
        <NearSide />
      </StaticMerge>
      <River />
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
