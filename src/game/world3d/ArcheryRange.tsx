import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { footKind, heightAt, ROCKS, treeSolids, type SolidTree } from "./field";
import { waterSurfaceAt } from "./lush/waterRuns";
import { live } from "./live";
import { offerPickup } from "../groundPickup";
import { useGame } from "../store";
import { playClip, sfx } from "../audio";
import { puffAt } from "./fx";
import {
  ARCHERY_TARGETS, TARGET_R, TARGET_T, TARGET_Y, TARGET_SOLID_R, addStuck, arrowLanding, arrowsInReach, bounceVel, groundSurface, inTargetFace,
  type StuckArrow, type Surface,
} from "./archery";

/**
 * Run 488 ARCHERY: the targets near Oakstead and Old Green, arrows that stay where they land, and walk-over pickup.
 * Rules live in archery.ts. One instanced mesh draws every stuck / falling arrow (iPad-safe), the four targets are
 * two merged meshes each.
 */
type Falling = { x: number; y: number; z: number; vx: number; vy: number; vz: number; t: number };
export const stuckArrows: StuckArrow[] = [];
const falling: Falling[] = [];
export const archeryStats = { stuck: 0, bounced: 0, broke: 0, picked: 0, bull: 0 };

if (typeof window !== "undefined") (window as unknown as { __archery?: unknown }).__archery = { stuckArrows, falling, archeryStats, bounce: (a: FlyArrow, nx: number, nz: number) => bounceArrow(a, nx, nz) };

// ---- tree trunks on a coarse grid (treeSolids can hold thousands of trunks) ----
const CELL = 8;
let gridSig = "";
let grid = new Map<string, SolidTree[]>();
function trunkGrid() {
  let n = 0;
  for (const l of treeSolids.values()) n += l.length;
  const sig = treeSolids.size + ":" + n;
  if (sig !== gridSig) {
    gridSig = sig;
    grid = new Map();
    for (const [k, l] of treeSolids) {
      if (k === "archery") continue;
      for (const t of l) {
        const key = Math.floor(t.x / CELL) + "," + Math.floor(t.z / CELL);
        let c = grid.get(key);
        if (!c) grid.set(key, (c = []));
        c.push(t);
      }
    }
  }
  return grid;
}
function trunkAt(x: number, z: number): SolidTree | null {
  const g = trunkGrid();
  const ix = Math.floor(x / CELL), iz = Math.floor(z / CELL);
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
    const c = g.get(ix + a + "," + (iz + b));
    if (c) for (const t of c) if (Math.hypot(x - t.x, z - t.z) < t.r + 0.05) return t;
  }
  return null;
}
function nearRock(x: number, z: number) {
  for (const r of ROCKS) {
    if (Math.abs(r.x - x) > 3.2 || Math.abs(r.z - z) > 3.2) continue;
    if (Math.hypot(r.x - x, r.z - z) < 2.6 * r.s + 0.3) return true;
  }
  return false;
}
function slopeAt(x: number, z: number) {
  const e = 0.6;
  return Math.max(Math.abs(heightAt(x + e, z) - heightAt(x - e, z)), Math.abs(heightAt(x, z + e) - heightAt(x, z - e))) / (2 * e);
}

type FlyArrow = { x: number; y: number; z: number; vx: number; vy: number; vz: number };
function dirOf(a: FlyArrow) {
  const s = Math.hypot(a.vx, a.vy, a.vz) || 1;
  return { dx: a.vx / s, dy: a.vy / s, dz: a.vz / s };
}
function stick(x: number, y: number, z: number, a: FlyArrow, on: StuckArrow["on"]) {
  const d = dirOf(a);
  addStuck(stuckArrows, { x, y, z, ...d, on, t: live.playT });
  archeryStats.stuck++;
}
function breakArrow(x: number, y: number, z: number) {
  puffAt(x, z, y, false);
  archeryStats.broke++;
}

/** A metal surface (shield, armour) turned the arrow: it pops back, falls and lies on the ground to pick up. nx/nz: outward normal. */
export function bounceArrow(a: FlyArrow, nx: number, nz: number) {
  const v = bounceVel(a.vx, a.vy, a.vz, nx, nz);
  falling.push({ x: a.x + nx * 0.15, y: a.y, z: a.z + nz * 0.15, ...v, t: 0 });
  if (falling.length > 8) falling.shift();
  archeryStats.bounced++;
  playClip("hit-metal", 0.7, { rate: 1.25 + Math.random() * 0.1 });
}

/**
 * One flight sub-step of a hero arrow, from (px, py, pz) to where it is now. Returns true when it hit a target face or a
 * tree trunk (it is stuck there and leaves the flying list).
 */
export function arrowMeetsProp(a: FlyArrow, px: number, py: number, pz: number): boolean {
  for (const t of ARCHERY_TARGETS) {
    if (Math.abs(a.x - t.x) > 3 || Math.abs(a.z - t.z) > 3) continue;
    const nx = Math.sin(t.yaw), nz = Math.cos(t.yaw);
    const d0 = (px - t.x) * nx + (pz - t.z) * nz;
    const d1 = (a.x - t.x) * nx + (a.z - t.z) * nz;
    // crossed (or is in) the straw: find the point on the face plane
    if (!(Math.abs(d1) <= TARGET_T || (d0 > 0) !== (d1 > 0))) continue;
    const k = Math.abs(d0 - d1) > 1e-6 ? Math.max(0, Math.min(1, d0 / (d0 - d1))) : 1;
    const x = px + (a.x - px) * k, y = py + (a.y - py) * k, z = pz + (a.z - pz) * k;
    const gy = heightAt(t.x, t.z);
    const r = inTargetFace(t, x, y, z, gy);
    if (r < 0) continue;
    stick(x, y, z, a, "target");
    sfx.arrowHit("wood");
    if (r < 0.2) {
      archeryStats.bull++;
      live.hint = "Bullseye!";
      playClip("item-pick", 0.55, { rate: 1.1 });
    }
    return true;
  }
  // target stand legs: wood
  for (const t of ARCHERY_TARGETS) {
    if (Math.hypot(a.x - t.x, a.z - t.z) < TARGET_SOLID_R * 0.6 && a.y < heightAt(t.x, t.z) + TARGET_Y + TARGET_R + 0.2) {
      stick(px, py, pz, a, "tree");
      sfx.arrowHit("wood");
      return true;
    }
  }
  const tr = trunkAt(a.x, a.z);
  if (tr && a.y < heightAt(tr.x, tr.z) + 4.2) {
    // sit on the bark, not inside the trunk
    const dx = px - tr.x, dz = pz - tr.z;
    const dd = Math.hypot(dx, dz) || 1;
    stick(tr.x + (dx / dd) * (tr.r + 0.02), a.y, tr.z + (dz / dd) * (tr.r + 0.02), a, "tree");
    sfx.arrowHit("wood");
    return true;
  }
  return false;
}

/**
 * The arrow came down (ground) or ran into a wall. wall: the material the wall is made of. Sticks, breaks or (metal)
 * bounces; plays the landing sound. (px, py, pz) is the sub-step before contact.
 */
export function settleArrow(a: FlyArrow, px: number, py: number, pz: number, into: "ground" | "wall", wall: "stone" | "wood" = "wood"): Surface {
  let s: Surface;
  if (into === "wall") s = wall;
  else if (waterSurfaceAt(a.x, a.z) != null) s = "water"; // drawn river / stream ribbons (footKind misses some of them)
  else s = groundSurface(slopeAt(a.x, a.z), footKind(a.x, a.z), nearRock(a.x, a.z));
  const what = arrowLanding(s);
  if (what === "stick") {
    if (into === "ground") {
      const gy = heightAt(a.x, a.z);
      stick(a.x, gy + 0.02, a.z, a, "ground");
    } else stick(px, py, pz, a, "wall");
    sfx.arrowHit("wood");
  } else if (what === "break") {
    breakArrow(a.x, a.y, a.z);
    if (s !== "water") sfx.arrowHit("stone");
  }
  return s;
}

function arrowGeo() {
  const parts: THREE.BufferGeometry[] = [];
  const col = (g: THREE.BufferGeometry, c: string) => {
    const cc = new THREE.Color(c);
    const n = g.getAttribute("position").count;
    const a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { a[i * 3] = cc.r; a[i * 3 + 1] = cc.g; a[i * 3 + 2] = cc.b; }
    g.setAttribute("color", new THREE.BufferAttribute(a, 3));
    return g.index ? g.toNonIndexed() : g;
  };
  // along +z: tip at z = +0.38, nock at -0.38
  parts.push(col(new THREE.CylinderGeometry(0.012, 0.012, 0.7, 5, 1).rotateX(Math.PI / 2), "#9a6b3c"));
  parts.push(col(new THREE.ConeGeometry(0.03, 0.09, 5, 1).rotateX(Math.PI / 2).translate(0, 0, 0.385), "#b9c0c6"));
  for (let k = 0; k < 3; k++) {
    const f = new THREE.PlaneGeometry(0.06, 0.13).translate(0.035, 0, -0.3).rotateZ((k * Math.PI * 2) / 3);
    parts.push(col(f, k === 0 ? "#d24a3a" : "#f1ece0"));
  }
  return mergeGeometries(parts.map((p) => { p.deleteAttribute("uv"); return p; }))!;
}

function targetGeos() {
  const wood: THREE.BufferGeometry[] = [];
  const legH = TARGET_Y + 0.25;
  for (const s of [-1, 1]) {
    // two splayed legs in front, one prop leg behind
    wood.push(new THREE.BoxGeometry(0.09, legH + 0.3, 0.09).translate(0, (legH + 0.3) / 2, 0).rotateZ(s * 0.18).translate(s * 0.34, 0, -0.1));
  }
  wood.push(new THREE.BoxGeometry(0.08, legH + 0.1, 0.08).translate(0, (legH + 0.1) / 2, 0).rotateX(-0.42).translate(0, 0, -0.2));
  wood.push(new THREE.BoxGeometry(0.86, 0.07, 0.07).translate(0, TARGET_Y - TARGET_R + 0.02, -0.1));
  const woodG = mergeGeometries(wood.map((g) => { g.deleteAttribute("uv"); return g.toNonIndexed(); }))!;
  // straw boss: a fat straw disc, its front painted in rings (straw, red, white, red, gold)
  const half = TARGET_T * 0.8;
  const paintG = (g: THREE.BufferGeometry, c: string) => {
    const n = g.getAttribute("position").count;
    const a = new Float32Array(n * 3);
    const cc = new THREE.Color(c);
    for (let i = 0; i < n; i++) { a[i * 3] = cc.r; a[i * 3 + 1] = cc.g; a[i * 3 + 2] = cc.b; }
    g.setAttribute("color", new THREE.BufferAttribute(a, 3));
    g.deleteAttribute("uv");
    return g.index ? g.toNonIndexed() : g;
  };
  const face: THREE.BufferGeometry[] = [paintG(new THREE.CylinderGeometry(TARGET_R, TARGET_R, half * 2, 24, 1).rotateX(Math.PI / 2).translate(0, TARGET_Y, 0), "#cfae62")];
  const bands: [number, number, string][] = [[0.86, 1.0, "#d8b86a"], [0.66, 0.86, "#c8463a"], [0.46, 0.66, "#f3eee2"], [0.24, 0.46, "#c8463a"]];
  for (const [r0, r1, c] of bands) face.push(paintG(new THREE.RingGeometry(TARGET_R * r0, TARGET_R * r1, 24, 1).translate(0, TARGET_Y, half + 0.004), c));
  face.push(paintG(new THREE.CircleGeometry(TARGET_R * 0.24, 16).translate(0, TARGET_Y, half + 0.004), "#f0c23a"));
  const g = mergeGeometries(face)!;
  return { wood: woodG, face: g };
}

const SLOTS = 48;
const _m = new THREE.Matrix4(), _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(1, 1, 1), _f = new THREE.Vector3(0, 0, 1), _d = new THREE.Vector3();

export function ArcheryRange() {
  const geo = useMemo(() => arrowGeo(), []);
  const tg = useMemo(() => targetGeos(), []);
  const woodMat = useMemo(() => new THREE.MeshLambertMaterial({ color: "#8a5a32" }), []);
  const faceMat = useMemo(() => new THREE.MeshLambertMaterial({ vertexColors: true }), []);
  const arrowMat = useMemo(() => new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), []);
  const inst = useRef<THREE.InstancedMesh>(null);
  const fullSaid = useRef(-99);
  useEffect(() => {
    treeSolids.set("archery", ARCHERY_TARGETS.map((t) => ({ x: t.x, z: t.z, r: TARGET_SOLID_R, k: "archery" })));
    return () => { treeSolids.delete("archery"); };
  }, []);
  useFrame((_, raw) => {
    const dt = Math.min(0.05, raw);
    const frozen = live.paused || Boolean(live.cine) || Boolean(live.house) || Boolean(live.dungeon);
    if (!frozen) {
      // bounced arrows fall and lie flat on the ground
      for (let i = falling.length - 1; i >= 0; i--) {
        const f = falling[i]!;
        f.t += dt;
        f.vy -= 14 * dt;
        f.x += f.vx * dt; f.y += f.vy * dt; f.z += f.vz * dt;
        const gy = heightAt(f.x, f.z);
        if (f.y <= gy + 0.03 || f.t > 3) {
          const yaw = Math.atan2(f.vx, f.vz) + 1.3;
          addStuck(stuckArrows, { x: f.x, y: gy + 0.03, z: f.z, dx: Math.sin(yaw), dy: 0, dz: Math.cos(yaw), on: "ground", t: live.playT });
          falling.splice(i, 1);
        }
      }
      // NUM-80: press the action button to pick arrows back up (nearest one per press).
      if (stuckArrows.length && !live.passedOut && useGame.getState().hasBow) {
        for (const i of arrowsInReach(stuckArrows, live.x, live.y, live.z, 1.5)) {
          const a = stuckArrows[i]!;
          offerPickup({
            key: "arrow-" + i,
            x: a.x,
            z: a.z,
            r: 1.5,
            verb: "Pick up",
            name: "Arrow",
            take: () => {
              const k = stuckArrows.indexOf(a);
              if (k < 0) return;
              const g = useGame.getState();
              if (g.addArrows(1) < 1) {
                if (live.playT - fullSaid.current > 6) {
                  fullSaid.current = live.playT;
                  live.hint = "Your quiver is full.";
                }
                return;
              }
              stuckArrows.splice(k, 1);
              archeryStats.picked += 1;
              playClip("loot-pick", 0.5, { rate: 1.12 + Math.random() * 0.08 });
            },
          });
        }
      }
    }
    const m = inst.current;
    if (!m) return;
    let n = 0;
    const put = (x: number, y: number, z: number, dx: number, dy: number, dz: number, sink: number) => {
      _d.set(dx, dy, dz).normalize();
      _q.setFromUnitVectors(_f, _d);
      _p.set(x - _d.x * (0.38 - sink), y - _d.y * (0.38 - sink), z - _d.z * (0.38 - sink));
      _m.compose(_p, _q, _s);
      m.setMatrixAt(n++, _m);
    };
    for (let i = 0; i < stuckArrows.length && n < SLOTS; i++) {
      const a = stuckArrows[i]!;
      // stuck ones sink their tip in; lying ones rest on their middle
      if (a.dy === 0 && a.on === "ground") put(a.x + a.dx * 0.38, a.y, a.z + a.dz * 0.38, a.dx, 0, a.dz, 0);
      else put(a.x, a.y, a.z, a.dx, a.dy, a.dz, a.on === "ground" ? 0.16 : 0.12);
    }
    for (const f of falling) if (n < SLOTS) {
      const s = Math.hypot(f.vx, f.vy, f.vz) || 1;
      put(f.x, f.y, f.z, Math.sin(f.t * 17) * 0.7 + f.vx / s, f.vy / s, Math.cos(f.t * 17) * 0.7 + f.vz / s, 0.38);
    }
    m.count = n;
    m.instanceMatrix.needsUpdate = true;
  });
  return (
    <group>
      {ARCHERY_TARGETS.map((t) => (
        <group key={t.id} position={[t.x, heightAt(t.x, t.z), t.z]} rotation={[0, t.yaw, 0]}>
          <mesh geometry={tg.wood} material={woodMat} castShadow />
          <mesh geometry={tg.face} material={faceMat} castShadow />
        </group>
      ))}
      <instancedMesh ref={inst} args={[geo, arrowMat, SLOTS]} frustumCulled={false} />
    </group>
  );
}
