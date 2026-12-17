import * as THREE from "three";
import { treeSolids, TREE_HOME, type SolidTree } from "./field";
import { treeInstances, treeInstKey, treeGeo, setTreeInstanceMatrix, type TreeInst } from "./lush/trees";
import { live } from "./live";

/**
 * Run 451 TREE_CHOP (Payton t1289u/t1290u): hit a trunk with the sword and a notch cut shows and grows; after 5-6 hits the
 * tree creaks, tips over slowly with its leaves shaking, lands, settles, sinks away and leaves a stump and 1-2 wood
 * bundles. Felled trees grow back after ~4 min once the hero is far away (or on reload).
 *
 * This file is the rules and state (no rendering); TreeChopFx.tsx draws it. Only LushForest trees from the two plain
 * forests ("broad" and "varietyTrees") can be felled: not the apple grove (forage), not the ancient / hush / dark
 * woods, the far tower, Pip's tree, the tower clearing, or anything by the tree house.
 */
export const CHOP_KEYS = new Set(["broad", "varietyTrees"]);
export const TIMES = { creak: 0.8, fall: 3.2, lie: 4.2, sink: 1.8, grow: 2.2, respawn: 240, far: 38 };

export type ChopPhase = "idle" | "creak" | "fall" | "lie" | "sink" | "stump" | "grow";
export type ChopTree = {
  key: string;
  solid: SolidTree;
  x0: number; // the solid's own spot (it is parked far away while the tree is down)
  z0: number;
  r0: number;
  inst: TreeInst;
  hits: number;
  need: number;
  face: number; // angle (three's x=sin, z=cos) from the trunk to the hero on the first hit
  phase: ChopPhase;
  t: number;
  dirX: number; // fall direction (away from the hero)
  dirZ: number;
  shake: number; // seconds since the last hit (shudder fades)
  shakeX: number;
  shakeZ: number;
  fellAt: number;
  notchDirty: boolean;
  bundled: boolean;
  trunk: { cx: number; cz: number; y: number; r: number } | null; // world trunk centre, notch height and radius there
};

export const chops = new Map<string, ChopTree>();
if (typeof window !== "undefined") (window as unknown as { __treeChops?: typeof chops }).__treeChops ??= chops; // QA probes
export const chopEvents = { landed: 0, hits: 0, felled: 0 };
/** NUM-89: how many TreeChopFx are drawn (the bundle pickup). The grove drops bundles only when one is. */
export const chopFx = { mounted: 0 };

function hashN(x: number, z: number) {
  const s = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453;
  return s - Math.floor(s);
}

/** The felled-tree test used by anyone who wants it (nothing else needs it: the solid's r drops to the stump). */
export function isFelled(key: string) {
  const c = chops.get(key);
  return !!c && c.phase !== "idle" && c.phase !== "grow";
}

const profileCache = new Map<string, { cx: number; cz: number; r: number } | null>();
/** Trunk centre and radius (geometry space) at local height y: the bark vertices in a thin band. */
function trunkAt(kind: TreeInst["kind"], variant: number, yL: number) {
  const k = `${kind}${variant}${live.quality === "high" ? "H" : "L"}@${yL.toFixed(2)}`;
  if (profileCache.has(k)) return profileCache.get(k)!;
  const g = treeGeo(kind, variant);
  const pos = g.getAttribute("position");
  const bark = g.getAttribute("aBark");
  let n = 0;
  let sx = 0;
  let sz = 0;
  const pts: number[] = [];
  const band = 0.1;
  for (let i = 0; i < pos.count; i++) {
    if (bark && bark.getZ(i) < 0.5) continue;
    const y = pos.getY(i);
    if (Math.abs(y - yL) > band) continue;
    pts.push(pos.getX(i), pos.getZ(i));
    sx += pos.getX(i);
    sz += pos.getZ(i);
    n++;
  }
  let out: { cx: number; cz: number; r: number } | null = null;
  if (n >= 6) {
    const cx = sx / n;
    const cz = sz / n;
    let r = 0;
    for (let i = 0; i < pts.length; i += 2) r += Math.hypot(pts[i]! - cx, pts[i + 1]! - cz);
    out = { cx, cz, r: r / n };
  }
  profileCache.set(k, out);
  return out;
}

const _s = new THREE.Vector3();
const _p = new THREE.Vector3();
function trunkWorld(inst: TreeInst, solid: SolidTree, notchH: number) {
  inst.m0.decompose(_p, new THREE.Quaternion(), _s);
  const yL = notchH / Math.max(0.2, _s.y);
  const prof = trunkAt(inst.kind, inst.variant, yL);
  if (!prof) return { cx: solid.x, cz: solid.z, y: _p.y + notchH, r: (solid.r / 1.15) * 0.85 };
  const w = new THREE.Vector3(prof.cx, yL, prof.cz).applyMatrix4(inst.m0);
  return { cx: w.x, cz: w.z, y: w.y, r: prof.r * Math.max(_s.x, _s.z) };
}

function choppable(t: SolidTree, key: string) {
  if (!CHOP_KEYS.has(key)) return false;
  if (t.r < 0.3 || t.r > 1.4) return false;
  if (Math.hypot(t.x - TREE_HOME.x, t.z - TREE_HOME.z) < 16) return false;
  return true;
}

/** The trunk (if any) near the blade tip. */
export function treeNearTip(tx: number, tz: number): { solid: SolidTree; key: string; inst: TreeInst } | null {
  let best: { solid: SolidTree; key: string; inst: TreeInst } | null = null;
  let bestD = Infinity;
  for (const [key, list] of treeSolids) {
    if (!CHOP_KEYS.has(key)) continue;
    for (const t of list) {
      const d = Math.hypot(tx - t.x, tz - t.z);
      if (d > t.r + 0.85 || d >= bestD) continue;
      if (!choppable(t, key)) continue;
      const inst = treeInstances.get(treeInstKey(t.x, t.z));
      if (!inst) continue;
      const c = chops.get(treeInstKey(t.x, t.z));
      if (c && c.phase !== "idle") continue; // already tipping / felled
      best = { solid: t, key, inst };
      bestD = d;
    }
  }
  return best;
}

/** One sword hit on a trunk near (tx,tz), from the hero at (hx,hz). Returns the tree if it was chopped. */
export function chopHit(tx: number, tz: number, hx: number, hz: number): ChopTree | null {
  if (live.climbing || live.house) return null;
  const f = treeNearTip(tx, tz);
  if (!f) return null;
  const key = treeInstKey(f.solid.x, f.solid.z);
  let c = chops.get(key);
  if (!c) {
    const tw = trunkWorld(f.inst, f.solid, 0.95);
    c = {
      key,
      solid: f.solid,
      x0: f.solid.x,
      z0: f.solid.z,
      r0: f.solid.r,
      inst: f.inst,
      hits: 0,
      need: 5 + (hashN(f.solid.x, f.solid.z) > 0.5 ? 1 : 0),
      face: Math.atan2(hx - tw.cx, hz - tw.cz),
      phase: "idle",
      t: 0,
      dirX: 0,
      dirZ: 0,
      shake: 9,
      shakeX: 0,
      shakeZ: 0,
      fellAt: 0,
      notchDirty: true,
      bundled: false,
      trunk: tw,
    };
    chops.set(key, c);
  }
  c.hits++;
  chopEvents.hits++;
  c.notchDirty = true;
  c.shake = 0;
  const dx = c.trunk!.cx - hx;
  const dz = c.trunk!.cz - hz;
  const dl = Math.hypot(dx, dz) || 1;
  c.shakeX = dx / dl;
  c.shakeZ = dz / dl;
  if (c.hits >= c.need) {
    c.phase = "creak";
    c.t = 0;
    c.dirX = dx / dl;
    c.dirZ = dz / dl;
  }
  return c;
}

export type Bundle = { id: number; x: number; y: number; z: number; vx: number; vy: number; vz: number; yaw: number; grounded: boolean; taken: boolean; age: number };
export const bundles: Bundle[] = [];
if (typeof window !== "undefined") (window as unknown as { __bundles?: Bundle[] }).__bundles ??= bundles; // QA probes
let bundleId = 1;
export function dropBundle(x: number, z: number, y: number, vx: number, vz: number, vy = 3.2) {
  if (bundles.length > 40) bundles.splice(0, bundles.length - 36);
  const b: Bundle = { id: bundleId++, x, y, z, vx, vy, vz, yaw: Math.random() * Math.PI, grounded: false, taken: false, age: 0 };
  bundles.push(b);
  return b;
}

export const BUNDLE_LEN = 0.56;
export const BUNDLE_R = 0.17; // half of the 0.35 m width
