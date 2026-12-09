import { useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { live } from "./live";
import { sfx } from "../audio";
import { heightAt, ROCKS, treeSolids } from "./field";
import { INNER_TREES, WALL_TREES } from "./forestPocket";
import { aimDirection, AIM_PITCH_MAX } from "../bowAim";
import { aimBlocked, hookPressRearms, stepAimExit, trackHookForAimExit } from "../bowAim";
import { isSwingHeld } from "../input";
import { roofAt, collideHouses, HOUSES, houseSize, houseLive, roofLift, roofStandY } from "./house";
import { FIELD_LEDGES, HOOK_OVERHANGS, hookOverhangDeckAt } from "./fieldLedges";
import { roofDims } from "./roofGeo";
import { FACES, wallBase } from "./walls";
import { useGame } from "../store";
import {
  HOOK_RANGE,
  HOOK_AIM_Y,
  GRAPPLE_GREEN,
  GRAPPLE_GRAY,
  hookRayHit,
  fieldRingAimAssist,
  hookFireDist,
  hookPullFrame,
  hookLineColor,
  hookSticks,
  grappleAimingNow,
  grappleCamPose,
  hookBonks,
  GRAPPLE_CAM_EASE,
  type GrappleTarget,
  type HookHit,
} from "../grappleAim";
import { grappleSfx } from "../grappleSfx";
export { HOOK_RANGE, GRAPPLE_GREEN, GRAPPLE_GRAY, hookSticks, hookLineColor } from "../grappleAim";

/** Run 424: hook flight / reel speeds (m/s), shared by tickHook and the chain sound length. */
const HOOK_OUT_SPEED = 34;
const HOOK_BACK_SPEED = 40;

/**
 * Run 152 GRAPPLE / Run 177 HOOK_LASER / Run 366 GRAPPLE_AIM (Payton): the grapple hook. While it's out the same
 * over-the-shoulder aim camera as the bow is used, and a laser leaves the hook tip toward the aim point. The line
 * is green on something it can stick to (wood, vines, house roofs, gold rings) and gray otherwise. Fire on green:
 * the hook flies out, sticks, and pulls you there (onto a roof or ledge top when it can). Fire on gray: a short
 * miss and it falls back. Reed Crypt / Hook Crossing gold rings still pull you onto dry ground.
 */
/** Wooden target posts (bullseye) in the meadow: across the east stream and by the home field. */
export const HOOK_POSTS = [
  { x: 86, z: 4 },
  { x: 86, z: 18 },
  { x: 62, z: 34 },
];
const WOOD_KEYS = ["grove", "broad", "hush"];
const AIM_Y = HOOK_AIM_Y;

type Circle = { x: number; z: number; r: number; wood: boolean; mover?: string };
/**
 * Brief 20 phase 10: moving hook targets (Brinecoil's gold shell rings). While listed, a hit pops the shell
 * (onHit) and the chain comes back — it does not pull you. Cleared each frame by the boss; set onHit once.
 */
export const hookMovers = {
  list: [] as { id: string; x: number; y: number; z: number }[],
  onHit: null as null | ((id: string) => void),
};
/**
 * Brief 20 phase 9d: hook targets inside a temple (the Reed Crypt's gold rings). A temple room mounts them; while
 * the hero is in a temple the field's trees and rocks (same x/z, other realm) are ignored.
 */
/**
 * Run 235: hook rings out in the Field (the Far Tower's high door ring). A hit calls onHit (no pull, the chain comes
 * back); the owner starts its own cutscene. `y` is the ring's real height so the laser points up at it.
 */
export type FieldRing = { id: string; x: number; z: number; y: number; r: number; onHit: () => void };
const fieldRingSets = new Map<string, FieldRing>();
export function setFieldRing(ring: FieldRing | null, id?: string) {
  if (ring) fieldRingSets.set(ring.id, ring);
  else if (id) fieldRingSets.delete(id);
}
/** Run 407 FAR_RING_REACH: the aim nudge onto a field ring (see grappleAim.fieldRingAimAssist). */
export function assistFieldRingAim(yaw: number, pitch: number, dt: number): { yaw: number; pitch: number } {
  // turnAim lets a drawn hook tilt past the usual cap (up to 1.5) so the assist can reach a high ring; with no ring in reach it stays at the cap.
  const capped = Math.min(pitch, AIM_PITCH_MAX);
  if (!fieldRingSets.size || live.dungeon) return { yaw, pitch: capped };
  const a = fieldRingAimAssist([...fieldRingSets.values()], { x: live.x, y: live.y + AIM_Y, z: live.z }, yaw, pitch);
  if (a.ring < 0) return { yaw, pitch: capped };
  const k = Math.min(1, dt * 7);
  const dyaw = Math.atan2(Math.sin(a.yaw - yaw), Math.cos(a.yaw - yaw));
  // close to the ring's pitch: lock on it, so a held W (which adds a little each frame) cannot overshoot the 1.5 m ring
  const near = Math.abs(a.pitch - pitch) < 0.12;
  return { yaw: yaw + dyaw * k, pitch: near ? a.pitch : pitch + (a.pitch - pitch) * k };
}
export function fieldRings(): FieldRing[] {
  return [...fieldRingSets.values()];
}
const RING_PREFIX = "ring:";
function fieldRingFor(mover: string | null | undefined): FieldRing | null {
  if (!mover || !mover.startsWith(RING_PREFIX)) return null;
  return fieldRingSets.get(mover.slice(RING_PREFIX.length)) ?? null;
}
const templeHookSets = new Map<string, { x: number; z: number; y?: number }[]>();
let templeHooks: { x: number; z: number; y?: number }[] = [];
/** Each temple room registers its rings under its own key (null removes them). */
export function setTempleHooks(key: string, list: { x: number; z: number; y?: number }[] | null) {
  if (list) templeHookSets.set(key, list);
  else templeHookSets.delete(key);
  templeHooks = [...templeHookSets.values()].flat();
}
export const TEMPLE_RING_R = 0.55;
function solidsNear(x: number, z: number): Circle[] {
  const out: Circle[] = [];
  for (const m of hookMovers.list) {
    if (Math.hypot(m.x - x, m.z - z) < HOOK_RANGE + 2) out.push({ x: m.x, z: m.z, r: TEMPLE_RING_R, wood: false, mover: m.id });
  }
  if (live.dungeon) {
    for (const p of templeHooks) if (Math.hypot(p.x - x, p.z - z) < HOOK_RANGE + 2) out.push({ x: p.x, z: p.z, r: TEMPLE_RING_R, wood: true });
    return out;
  }
  const near = (c: { x: number; z: number }) => Math.abs(c.x - x) < HOOK_RANGE + 4 && Math.abs(c.z - z) < HOOK_RANGE + 4;
  for (const r of fieldRingSets.values()) if (near(r)) out.push({ x: r.x, z: r.z, r: r.r, wood: false, mover: RING_PREFIX + r.id });
  for (const [k, list] of treeSolids) {
    const wood = WOOD_KEYS.includes(k);
    for (const t of list) if (near(t)) out.push({ x: t.x, z: t.z, r: Math.max(0.25, t.r), wood });
  }
  for (const t of [...INNER_TREES, ...WALL_TREES]) if (near(t)) out.push({ x: t.x, z: t.z, r: t.r * 0.5, wood: true });
  for (const p of HOOK_POSTS) if (near(p)) out.push({ x: p.x, z: p.z, r: 0.3, wood: true });
  for (const r of ROCKS) if (near(r)) out.push({ x: r.x, z: r.z, r: r.r, wood: false });
  return out;
}

function hookWorld(): string | null {
  if (live.dungeon) return null;
  return (useGame.getState().currentWorld as string | null) ?? "meadow";
}

function hookRoofAt(x: number, z: number): number {
  const w = hookWorld();
  if (!w) return 0;
  try {
    let best = roofAt(x, z, w) || 0;
    const oh = w === "meadow" ? hookOverhangDeckAt(x, z) : null;
    if (oh) best = Math.max(best, heightAt(oh.x, oh.z) + oh.deck);
    // The standable pad is a tight 0.4 box; the visual eaves are wider, so a hook on the tiles still counts.
    for (const h of HOUSES) {
      if (h.world !== w || !houseLive(h)) continue;
      if (h.kind === "shrine" || h.kind === "eatery") continue;
      const { w: hw, d: hd } = houseSize(h);
      const fx = h.kind === "mill" ? 2.8 : hw * 0.55;
      const fz = h.kind === "mill" ? 2.8 : hd * 0.55;
      if (Math.abs(x - h.x) <= fx && Math.abs(z - h.z) <= fz) {
        best = Math.max(best, heightAt(h.x, h.z) + roofLift(h));
      }
    }
    return best;
  } catch {
    return 0;
  }
}

function hookWallAt(x: number, y: number, z: number): boolean {
  const w = hookWorld();
  if (!w) return false;
  try {
    for (const h of HOUSES) {
      if (h.world !== w || !houseLive(h)) continue;
      if (h.kind === "shrine" || h.kind === "eatery") continue;
      const { w: hw, d: hd } = houseSize(h);
      if (Math.abs(x - h.x) > hw * 0.45 || Math.abs(z - h.z) > hd * 0.45) continue;
      const gy = heightAt(h.x, h.z);
      const ry = gy + roofLift(h);
      if (y > gy + 0.3 && y < ry - 0.25) return true;
    }
    return false;
  } catch {
    return false;
  }
}

/** Build the 3D hook targets around the hero (posts, trees, rings, vines, movers, foes). */
export function hookTargets(x = live.x, z = live.z): GrappleTarget[] {
  const out: GrappleTarget[] = [];
  for (const m of hookMovers.list) {
    if (Math.hypot(m.x - x, m.z - z) < HOOK_RANGE + 2) {
      out.push({ kind: "mover", x: m.x, y: m.y, z: m.z, r: TEMPLE_RING_R, shape: "sphere", mover: m.id, landY: m.y, landX: m.x, landZ: m.z });
    }
  }
  if (live.dungeon) {
    for (const p of templeHooks) {
      if (Math.hypot(p.x - x, p.z - z) < HOOK_RANGE + 2) {
        const y = p.y ?? heightAt(p.x, p.z) + AIM_Y;
        out.push({ kind: "ring", x: p.x, y, z: p.z, r: TEMPLE_RING_R, shape: "sphere", landY: heightAt(p.x, p.z), landX: p.x, landZ: p.z });
      }
    }
    return out;
  }
  const near = (c: { x: number; z: number }) => Math.abs(c.x - x) < HOOK_RANGE + 4 && Math.abs(c.z - z) < HOOK_RANGE + 4;
  for (const r of fieldRingSets.values()) if (near(r)) {
    out.push({ kind: "mover", x: r.x, y: r.y, z: r.z, r: r.r, shape: "sphere", mover: RING_PREFIX + r.id, landY: r.y, landX: r.x, landZ: r.z });
  }
  for (const [k, list] of treeSolids) {
    const wood = WOOD_KEYS.includes(k);
    for (const t of list) if (near(t)) {
      const gy = heightAt(t.x, t.z);
      out.push({ kind: wood ? "wood" : "stone", x: t.x, y: gy, z: t.z, r: Math.max(0.25, t.r), top: gy + 8, landY: gy, landX: t.x, landZ: t.z });
    }
  }
  for (const t of [...INNER_TREES, ...WALL_TREES]) if (near(t)) {
    const gy = heightAt(t.x, t.z);
    out.push({ kind: "wood", x: t.x, y: gy, z: t.z, r: t.r * 0.5, top: gy + 8, landY: gy, landX: t.x, landZ: t.z });
  }
  for (const p of HOOK_POSTS) if (near(p)) {
    const gy = heightAt(p.x, p.z);
    out.push({ kind: "wood", x: p.x, y: gy, z: p.z, r: 0.3, top: gy + 2.5, landY: gy, landX: p.x, landZ: p.z });
  }
  // Run 433 HOOK_OVERHANGS: the bullseye board on the deck's front lip is a roof-type target; landing is the deck top.
  for (const o of HOOK_OVERHANGS) if (near(o)) {
    const gy = heightAt(o.x, o.z);
    const top = gy + o.deck;
    const fx = Math.sin(o.yaw), fz = Math.cos(o.yaw); // deck's local +z (front lip) in world
    out.push({
      kind: "roof",
      x: o.x + fx * o.hz,
      y: top + 0.55,
      z: o.z + fz * o.hz,
      r: 0.6,
      shape: "aabb",
      hx: 0.6,
      hy: 0.6,
      hz: 0.6,
      landX: o.x,
      landY: top + 0.05,
      landZ: o.z,
    });
  }
  for (const r of ROCKS) if (near(r)) {
    const gy = heightAt(r.x, r.z);
    const hh = Math.max(0.6, (r as { r: number; s?: number }).r * 1.15);
    out.push({ kind: "stone", x: r.x, y: gy, z: r.z, r: r.r, top: gy + hh });
  }
  for (const f of FACES) {
    if (!f.vine) continue;
    if (!near(f)) continue;
    const base = wallBase(f.x, f.z);
    const hx = f.along === "x" ? f.half + 0.35 : 0.55;
    const hz = f.along === "z" ? f.half + 0.35 : 0.55;
    const cx = f.x + (f.along === "z" ? f.side * 0.35 : 0);
    const cz = f.z + (f.along === "x" ? f.side * 0.35 : 0);
    out.push({
      kind: "vine",
      x: cx,
      y: base + f.h * 0.5,
      z: cz,
      r: Math.max(hx, hz),
      shape: "aabb",
      hx,
      hy: f.h * 0.5 + 0.2,
      hz,
      landX: cx,
      landY: base + f.h,
      landZ: cz,
    });
  }
  const world = hookWorld();
  if (world) {
    for (const h of HOUSES) {
      if (h.world !== world || !houseLive(h)) continue;
      if (h.kind === "shrine" || h.kind === "eatery") continue;
      if (Math.hypot(h.x - x, h.z - z) > HOOK_RANGE + 12) continue;
      const { w: hw, d: hd } = houseSize(h);
      const gy = heightAt(h.x, h.z);
      const ry = gy + roofLift(h);
      const landY = roofStandY(h, h.x, h.z);
      // Roof slab (visual eaves) — landing snaps to the house centre so he stands on the tiles, not the edge.
      out.push({
        kind: "roof",
        x: h.x,
        y: ry,
        z: h.z,
        r: Math.max(hw, hd) * 0.55,
        shape: "aabb",
        hx: (h.kind === "mill" ? 2.8 : hw * 0.55),
        hy: 0.4,
        hz: (h.kind === "mill" ? 2.8 : hd * 0.55),
        landX: h.x,
        landY,
        landZ: h.z,
      });
      // Solid house body: a level shot hits the wall (gray) instead of flying through to a far roof.
      const wallH = Math.max(0.4, (ry - gy) * 0.5 - 0.25);
      out.push({
        kind: "stone",
        x: h.x,
        y: gy + 0.4 + wallH,
        z: h.z,
        r: Math.max(hw, hd) * 0.45,
        shape: "aabb",
        hx: hw * 0.45,
        hy: wallH,
        hz: hd * 0.45,
      });
    }
    for (const L of FIELD_LEDGES) {
      if (Math.hypot(L.x - x, L.z - z) > HOOK_RANGE + 12) continue;
      const gy = heightAt(L.x, L.z);
      out.push({
        kind: "stone",
        x: L.x,
        y: gy,
        z: L.z,
        r: Math.max(L.rx, L.rz),
        top: gy + L.h,
        shape: "cyl",
      });
    }
  }
  for (const [id, p] of Object.entries(live.foeTrack)) {
    if ((live.foeHp[id] ?? 1) <= 0) continue;
    if (!near(p)) continue;
    const gy = heightAt(p.x, p.z);
    out.push({ kind: "foe", x: p.x, y: gy + 0.7, z: p.z, r: 0.8, top: gy + 2.0, foe: id });
  }
  return out;
}

/** Pull landing for a roof hit: the house centre / standable pad, not the eave the ray first kissed. */
function snapRoofLand(hit: HookHit): HookHit {
  if (hit.kind !== "roof") return hit;
  const w = hookWorld();
  if (!w) return hit;
  // Run 433 HOOK_OVERHANGS: a hit on (or a landing on) a grapple deck keeps the deck's own landing spot.
  if (w === "meadow" && (hookOverhangDeckAt(hit.x, hit.z) || (hit.landX != null && hit.landZ != null && hookOverhangDeckAt(hit.landX, hit.landZ)))) return hit;
  let best: (typeof HOUSES)[number] | null = null;
  let bestD = 1e9;
  for (const h of HOUSES) {
    if (h.world !== w || !houseLive(h)) continue;
    if (h.kind === "shrine" || h.kind === "eatery") continue;
    const d = Math.hypot(h.x - hit.x, h.z - hit.z);
    const { w: hw, d: hd } = houseSize(h);
    if (d < Math.max(hw, hd, 4) && d < bestD) {
      best = h;
      bestD = d;
    }
  }
  if (!best) return hit;
  // Stand on the slope that faces the incoming hook, not inside the ridge cap at the house centre.
  const { d: hd } = houseSize(best);
  const { half } = roofDims(hd);
  const toward = Math.sign(hit.z - best.z) || 1;
  const landX = best.x;
  const landZ = best.z + toward * half * 0.28;
  const landY = roofStandY(best, landX, landZ);
  return { ...hit, landX, landY, landZ };
}

function snapshotHit(h: HookHit): HookHit & { t: number } {
  return { ...h, t: live.playT };
}

/** First solid along the 3D aim (yaw + pitch), or the end of the range. */
export function hookAim(): HookHit {
  const fresh = live.hookSight && live.playT - live.hookSight.t < 0.25 ? live.hookSight : null;
  if (fresh && typeof fresh.d === "number") {
    return snapRoofLand({
      x: fresh.x, y: fresh.y, z: fresh.z, d: fresh.d,
      kind: (fresh.kind as HookHit["kind"]) ?? "none",
      stick: Boolean(fresh.stick),
      wood: Boolean(fresh.wood),
      foe: fresh.foe ?? null,
      mover: fresh.mover ?? null,
      landX: fresh.landX ?? fresh.x,
      landY: fresh.landY ?? fresh.y,
      landZ: fresh.landZ ?? fresh.z,
    });
  }
  let yaw = live.yaw;
  const lk = live.lock as { x?: number; z?: number } | null;
  // iPad-friendly: only snap yaw onto a nearby ring when the aim is nearly level, so a free look at a roof is left alone.
  if (lk && typeof lk.x === "number" && typeof lk.z === "number") yaw = Math.atan2(-(lk.x - live.x), -(lk.z - live.z));
  else if (Math.abs(live.aimPitch) < 0.35) {
    if (live.dungeon || hookMovers.list.length) yaw = ringAssist(yaw, live.x, live.z, [...templeHooks, ...hookMovers.list]);
    else if (fieldRingSets.size) yaw = ringAssist(yaw, live.x, live.z, [...fieldRingSets.values()]);
  }
  const dir = aimDirection(yaw, live.aimPitch);
  const o = { x: live.x, y: live.y + AIM_Y, z: live.z };
  return snapRoofLand(hookRayHit(o, dir, hookTargets(live.x, live.z), { ground: heightAt, roof: hookRoofAt, wall: hookWallAt }, HOOK_RANGE));
}

/**
 * 9d (iPad-friendly): in a temple, a gold ring within about 14 degrees of where he faces and in range pulls the aim
 * onto itself, so a rough aim on a touch screen still catches the ring.
 */
export function ringAssist(yaw: number, x = live.x, z = live.z, rings = templeHooks): number {
  let best = 0.25;
  let out = yaw;
  for (const p of rings) {
    const d = Math.hypot(p.x - x, p.z - z);
    if (d > HOOK_RANGE || d < 1) continue;
    const want = Math.atan2(-(p.x - x), -(p.z - z));
    const da = Math.abs(Math.atan2(Math.sin(want - yaw), Math.cos(want - yaw)));
    if (da < best) {
      best = da;
      out = want;
    }
  }
  return out;
}

export function fireHook() {
  if (live.hook) return;
  // Run 431 AIM_EXIT: after a shot, aim is off; the first fresh press only turns aim back on.
  if (hookPressRearms()) return;
  const a = hookAim();
  const d = hookFireDist(a.d, a.kind);
  const dir = aimDirection(live.yaw, live.aimPitch);
  const x = a.kind === "none" ? live.x + dir.x * d : a.x;
  const y = a.kind === "none" ? live.y + AIM_Y + dir.y * d : a.y;
  const z = a.kind === "none" ? live.z + dir.z * d : a.z;
  live.hook = {
    phase: "out",
    t: 0,
    x,
    z,
    d,
    wood: a.wood && a.stick,
    foe: a.foe,
    tip: 0,
    y0: live.y,
    mover: a.mover,
    y,
    kind: a.kind,
    landX: a.landX,
    landY: a.landY,
    landZ: a.landZ,
  };
  sfx.throw();
  // Run 424 GRAPPLE_CHAIN: rattling / whirring chain while it shoots out.
  grappleSfx.chainOut(d / HOOK_OUT_SPEED + 0.05);
}

/** Run 424: a hook impact on something it can't stick to (sparks are drawn by HookFx). */
export const hookBonk = { x: 0, y: 0, z: 0, t: -9, n: 0 };

/** Each frame. Returns a foe id to strike once (the hook reached it). */
export function tickHook(dt: number): string | null {
  const h = live.hook;
  if (!h) return null;
  h.t += dt;
  let strike: string | null = null;
  if (h.phase === "out") {
    h.tip = Math.min(h.d, h.tip + dt * HOOK_OUT_SPEED);
    if (h.tip >= h.d) {
      grappleSfx.chainStop(); // the hook has landed: the rattle ends
      const fr = fieldRingFor(h.mover);
      if (fr) {
        // run 235: a Field ring (Far Tower high door): its owner takes over (cutscene), the chain comes back.
        h.phase = "back";
        sfx.material("metal", true);
        fr.onHit();
      } else if (h.mover) {
        // phase 10: Brinecoil shell rings — pop, then come back (no pull)
        hookMovers.onHit?.(h.mover);
        h.phase = "back";
        sfx.material("metal", true);
      } else if (h.foe) {
        strike = h.foe;
        h.phase = "back";
      } else if (h.wood) {
        h.phase = "pull";
        sfx.material("wood", true);
      } else {
        h.phase = "back";
        if (hookBonks(h.kind, false)) {
          // Run 424 GRAPPLE_BONK (Payton, Dec 8): hit stone / a wall / the ground: sparks + a metallic clink.
          hookBonk.x = h.x;
          hookBonk.y = h.y ?? heightAt(h.x, h.z) + AIM_Y;
          hookBonk.z = h.z;
          hookBonk.t = live.playT;
          hookBonk.n++;
          grappleSfx.clink();
        } else {
          sfx.block();
        }
        grappleSfx.chainBack(h.d / HOOK_BACK_SPEED + 0.05);
      }
    }
  } else if (h.phase === "pull") {
    // Brief 20 phase 9d/e: rings still carry you level at the height you fired from so a pull over water stays dry.
    // Run 366: a roof or vine lift also raises y onto the landing.
    const done = hookPullFrame(live, h, dt, heightAt);
    live.speed = 0;
    h.tip = Math.hypot((h.landX ?? h.x) - live.x, (h.landZ ?? h.z) - live.z);
    if (done || h.t > 3) {
      if (h.kind === "roof" || h.kind === "vine") {
        if (h.landX != null) live.x = h.landX;
        if (h.landZ != null) live.z = h.landZ;
        if (h.landY != null) live.y = h.landY;
        live.grounded = true;
      }
      live.hook = null;
      return null;
    }
  } else {
    h.tip = Math.max(0, h.tip - dt * HOOK_BACK_SPEED);
    if (h.tip <= 0) live.hook = null;
  }
  return strike;
}

/** Scene ray: only meshes already tagged with userData.grapple (never the whole scene — skinned hero bones can lack a matrixWorld). */
function collectTagged(root: THREE.Object3D, out: THREE.Object3D[]) {
  if (root.userData?.grapple === "wood" || root.userData?.grapple === "vine" || root.userData?.grapple === "roof" || root.userData?.grapple === "ring") {
    out.push(root);
  }
  for (const c of root.children) collectTagged(c, out);
}
function pickTaggedGrapple(scene: THREE.Object3D, from: THREE.Vector3, dir: { x: number; y: number; z: number }): HookHit | null {
  try {
    const tagged: THREE.Object3D[] = [];
    collectTagged(scene, tagged);
    if (!tagged.length) return null;
    const rc = new THREE.Raycaster(from, new THREE.Vector3(dir.x, dir.y, dir.z).normalize(), 0.25, HOOK_RANGE);
    const hits = rc.intersectObjects(tagged, true);
    for (const hit of hits) {
      let o: THREE.Object3D | null = hit.object;
      let kind: HookHit["kind"] | null = null;
      while (o) {
        const n = (o.name || "").toLowerCase();
        if (n.includes("hero") || o.userData?.hero || n === "herohooktip") break;
        const g = o.userData?.grapple;
        if (g === "wood" || g === "vine" || g === "roof" || g === "ring") { kind = g; break; }
        o = o.parent;
      }
      if (!kind) continue;
      const landY = kind === "roof" ? (hookRoofAt(hit.point.x, hit.point.z) || hit.point.y) : hit.point.y;
      return {
        x: hit.point.x, y: hit.point.y, z: hit.point.z, d: hit.distance, kind,
        stick: hookSticks(kind), wood: kind === "wood" || kind === "ring" || kind === "vine" || kind === "roof",
        foe: null, mover: null, landX: hit.point.x, landY, landZ: hit.point.z,
      };
    }
  } catch {
    return null;
  }
  return null;
}

/** Laser while aiming; metal chain + big multi-prong hook while it flies; sparks on a bonk. */
/** Run 426 BRAID (Payton): three thin chains twisted together; 3 strands x up to 120 small links. */
const MAX_LINKS = 360;
const BRAID_STRANDS = 3;
/** How far each strand sits from the rope's centre line (m). */
const BRAID_RADIUS = 0.05;
/** Distance along the rope for one full twist of a strand (m). */
const BRAID_PITCH = 0.8;
/** Distance between link centres along the chain (links overlap so they interlock). */
const LINK_STEP = 0.1;
const MAX_SPARKS = 48;
const SPARK_LIFE = 0.55;

export function HookFx() {
  const laser = useRef<THREE.Mesh>(null);
  const laserMat = useRef<THREE.MeshBasicMaterial>(null);
  const links = useRef<THREE.InstancedMesh>(null);
  const tip = useRef<THREE.Group>(null);
  const sparks = useRef<THREE.InstancedMesh>(null);
  const flash = useRef<THREE.Mesh>(null);
  const flashMat = useRef<THREE.MeshBasicMaterial>(null);
  const { scene, camera } = useThree();
  const tipObj = useRef<THREE.Object3D | null>(null);
  const linkGeo = useMemo(() => new THREE.TorusGeometry(0.048, 0.016, 5, 8), []);
  const sparkGeo = useMemo(() => new THREE.BoxGeometry(0.11, 0.11, 1), []);
  const pool = useMemo(
    () => Array.from({ length: MAX_SPARKS }, () => ({ on: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, age: 0, life: SPARK_LIFE })),
    [],
  );
  const seenBonk = useRef(0);
  const cam = useRef({ u: 0, look: new THREE.Vector3(), hasLook: false });

  const T = useMemo(
    () => ({
      m: new THREE.Matrix4(),
      q: new THREE.Quaternion(),
      q2: new THREE.Quaternion(),
      qAlign: new THREE.Quaternion(),
      qLink: new THREE.Quaternion(),
      p: new THREE.Vector3(),
      s: new THREE.Vector3(),
      dir: new THREE.Vector3(),
      a: new THREE.Vector3(),
      b: new THREE.Vector3(),
      up: new THREE.Vector3(0, 1, 0),
      zAxis: new THREE.Vector3(0, 0, 1),
      side: new THREE.Vector3(),
      side2: new THREE.Vector3(),
      tangent: new THREE.Vector3(),
      radial: new THREE.Vector3(),
      binorm: new THREE.Vector3(),
      basePos: new THREE.Vector3(),
      baseQ: new THREE.Quaternion(),
      eye: new THREE.Vector3(),
      look: new THREE.Vector3(),
      mq: new THREE.Matrix4(),
    }),
    [],
  );

  const handPos = (out: THREE.Vector3) => {
    if (!tipObj.current || !tipObj.current.parent) tipObj.current = scene.getObjectByName("heroHookTip") ?? null;
    if (tipObj.current) tipObj.current.getWorldPosition(out);
    else {
      const fx = -Math.sin(live.yaw), fz = -Math.cos(live.yaw);
      out.set(live.x + fx * 0.55, live.y + AIM_Y + 0.12, live.z + fz * 0.55);
    }
    return out;
  };

  const burst = (x: number, y: number, z: number) => {
    // Sparks fly back toward the hero and upward, in a wide cone.
    const bx = live.x - x, bz = live.z - z;
    const bl = Math.hypot(bx, bz) || 1;
    const nx = bx / bl, nz = bz / bl;
    let made = 0;
    for (const s of pool) {
      if (s.on) continue;
      const spread = (Math.random() - 0.5) * 2.6;
      const c = Math.cos(spread), sn = Math.sin(spread);
      const ox = nx * c - nz * sn, oz = nx * sn + nz * c;
      const spd = 3.2 + Math.random() * 4.5;
      s.on = true;
      s.x = x + ox * 0.05;
      s.y = y + (Math.random() - 0.3) * 0.1;
      s.z = z + oz * 0.05;
      s.vx = ox * spd;
      s.vy = 2.2 + Math.random() * 4.2;
      s.vz = oz * spd;
      s.age = 0;
      s.life = SPARK_LIFE * (0.75 + Math.random() * 0.5);
      if (++made >= 18) break;
    }
  };

  useFrame((_, rawDt) => {
    try {
      const dt = Math.min(0.1, Math.max(0, rawDt));
      const sparkDt = (window as unknown as { __hookSparkFreeze?: boolean }).__hookSparkFreeze ? 0 : dt; // QA: hold the sparks still for a screenshot
      stepAimExit(isSwingHeld());
      trackHookForAimExit(live.hook);
      const h = live.hook;
      // ---- aim laser (only the line; no dot / reticle) ----
      let laserEnd: { x: number; y: number; z: number } | null = null;
      let show = false;
      const out = live.holding === "hook" && !live.itemsAway && !live.mounted && !live.swim;
      if (out) grappleSfx.preload();
      if (laser.current && out && !h && !aimBlocked()) {
        handPos(T.a);
        const dir = aimDirection(live.yaw, live.aimPitch);
        const analytical = hookRayHit(
          { x: live.x, y: live.y + AIM_Y, z: live.z },
          dir,
          hookTargets(live.x, live.z),
          { ground: heightAt, roof: hookRoofAt, wall: hookWallAt },
          HOOK_RANGE,
        );
        let a: HookHit = analytical;
        const tagged = pickTaggedGrapple(scene, T.a, dir);
        if (tagged && tagged.d <= a.d + 0.05) a = tagged;
        live.hookSight = snapshotHit(snapRoofLand(a));
        T.b.set(a.x, a.y, a.z);
        laserEnd = { x: a.x, y: a.y, z: a.z };
        T.dir.subVectors(T.b, T.a);
        const l = T.dir.length();
        if (l > 0.05) {
          show = true;
          laser.current.position.copy(T.a).addScaledVector(T.dir, 0.5);
          T.q.setFromUnitVectors(T.up, T.dir.clone().normalize());
          laser.current.quaternion.copy(T.q);
          laser.current.scale.set(1, l, 1);
          if (laserMat.current) laserMat.current.color.set(hookLineColor(a.kind));
        }
      } else {
        live.hookSight = null;
      }
      if (laser.current) laser.current.visible = show;

      // ---- metal chain + big hook ----
      const chainOn = Boolean(h);
      if (links.current) links.current.visible = chainOn;
      if (tip.current) tip.current.visible = chainOn;
      if (h && links.current && tip.current) {
        handPos(T.a);
        const ty = fieldRingFor(h.mover)?.y ?? h.y ?? heightAt(h.x, h.z) + AIM_Y;
        T.b.set(h.x, ty, h.z);
        T.dir.subVectors(T.b, T.a);
        const full = T.dir.length() || 1;
        T.dir.multiplyScalar(1 / full);
        const u = h.phase === "pull" ? 1 : Math.min(1, h.d > 0.01 ? h.tip / h.d : 1);
        const len = Math.max(0.05, full * u);
        // head sits at the chain's end, pointing along the chain
        const headLen = 0.86;
        // Run 429: latched (pulling) — sink the arrowhead a little into the wood so it reads as stuck.
        const stuckIn = h.phase === "pull" ? 0.16 : 0;
        // Run 429: the braid now ends at the arrowhead's eye ring (about 0.86 m back from the point) so the barbs stay visible.
        const chainLen = Math.max(0.02, len - headLen * 0.72 + stuckIn); // 0.72: reach the eye ring (was 1.0, left a gap in flight)
        T.qAlign.setFromUnitVectors(T.zAxis, T.dir); // hook head: +Z along the chain
        T.qLink.setFromUnitVectors(T.up, T.dir); // links: long (local Y) axis along the chain
        tip.current.position.copy(T.a).addScaledVector(T.dir, len - headLen * 0.45 + stuckIn);
        tip.current.quaternion.copy(T.qAlign);
        const perStrand = Math.max(0, Math.floor(chainLen / LINK_STEP));
        // basis across the rope
        T.side.crossVectors(T.dir, Math.abs(T.dir.y) > 0.9 ? T.zAxis : T.up).normalize();
        T.side2.crossVectors(T.dir, T.side).normalize();
        let idx = 0;
        for (let k = 0; k < BRAID_STRANDS; k++) {
          const phase = (k * Math.PI * 2) / BRAID_STRANDS;
          for (let i = 0; i < perStrand && idx < MAX_LINKS; i++, idx++) {
            // stagger alternate strands half a link so links of neighbouring strands interlock
            const d = (i + 0.5 + (k % 2) * 0.5) * LINK_STEP;
            if (d > chainLen) break;
            const a = phase + (d / BRAID_PITCH) * Math.PI * 2;
            const ca = Math.cos(a), sa = Math.sin(a);
            T.p.copy(T.a)
              .addScaledVector(T.dir, d)
              .addScaledVector(T.side, ca * BRAID_RADIUS)
              .addScaledVector(T.side2, sa * BRAID_RADIUS);
            // link long axis follows the strand's helix direction
            const ha = (BRAID_RADIUS * Math.PI * 2) / BRAID_PITCH;
            T.tangent.copy(T.dir).addScaledVector(T.side, -sa * ha).addScaledVector(T.side2, ca * ha).normalize();
            T.qLink.setFromUnitVectors(T.up, T.tangent);
            // face-on / edge-on alternating so each strand looks like a real chain
            T.radial.copy(T.side).multiplyScalar(ca).addScaledVector(T.side2, sa).normalize();
            T.q2.setFromUnitVectors(T.zAxis, T.radial);
            // keep the link's plane through the strand tangent: build from tangent + radial
            T.binorm.crossVectors(T.tangent, T.radial).normalize();
            T.radial.crossVectors(T.binorm, T.tangent).normalize();
            if (i % 2) T.mq.makeBasis(T.radial, T.tangent, T.binorm);
            else T.mq.makeBasis(T.binorm, T.tangent, T.radial);
            T.q.setFromRotationMatrix(T.mq);
            T.s.set(1, 1.3, 1);
            T.m.compose(T.p, T.q, T.s);
            links.current.setMatrixAt(idx, T.m);
          }
        }
        for (; idx < MAX_LINKS; idx++) {
          T.p.set(0, -9999, 0);
          T.q.identity();
          T.s.set(0.0001, 0.0001, 0.0001);
          T.m.compose(T.p, T.q, T.s);
          links.current.setMatrixAt(idx, T.m);
        }
        links.current.instanceMatrix.needsUpdate = true;
      }

      // ---- sparks on a bonk ----
      if (hookBonk.n !== seenBonk.current) {
        seenBonk.current = hookBonk.n;
        burst(hookBonk.x, hookBonk.y, hookBonk.z);
      }
      if (sparks.current) {
        let any = false;
        for (let i = 0; i < MAX_SPARKS; i++) {
          const s = pool[i]!;
          if (s.on) {
            s.age += sparkDt;
            if (s.age >= s.life) s.on = false;
            else {
              s.vy -= 11 * sparkDt;
              s.x += s.vx * sparkDt;
              s.y += s.vy * sparkDt;
              s.z += s.vz * sparkDt;
            }
          }
          if (s.on) {
            any = true;
            const k = 1 - s.age / s.life;
            T.dir.set(s.vx, s.vy, s.vz);
            const sp = T.dir.length() || 1;
            T.dir.multiplyScalar(1 / sp);
            T.q.setFromUnitVectors(T.zAxis, T.dir);
            T.p.set(s.x, s.y, s.z);
            const len = (0.5 + sp * 0.09) * (0.5 + 0.5 * k);
            T.s.set(0.6 + 0.4 * k, 0.6 + 0.4 * k, len);
          } else {
            T.p.set(0, -9999, 0);
            T.q.identity();
            T.s.set(0.0001, 0.0001, 0.0001);
          }
          T.m.compose(T.p, T.q, T.s);
          sparks.current.setMatrixAt(i, T.m);
        }
        sparks.current.instanceMatrix.needsUpdate = true;
        sparks.current.visible = any;
      }
      if (flash.current && flashMat.current) {
        const age = live.playT - hookBonk.t;
        const on = hookBonk.n > 0 && age >= 0 && age < 0.16;
        flash.current.visible = on;
        if (on) {
          flash.current.position.set(hookBonk.x, hookBonk.y, hookBonk.z);
          flash.current.quaternion.copy(camera.quaternion);
          const k = age / 0.16;
          flash.current.scale.setScalar(0.5 + k * 0.9);
          flashMat.current.opacity = 0.95 * (1 - k);
        }
      }

      // ---- high grapple aim camera (Run 424) ----
      const c = cam.current;
      const want = grappleAimingNow(live) && !live.shotCam && !live.cine && !live.climbing ? 1 : 0;
      const cdt = Math.min(0.05, live.realDt > 0 ? live.realDt : dt);
      c.u += (want - c.u) * (1 - Math.exp(-cdt * GRAPPLE_CAM_EASE));
      if (Math.abs(want - c.u) < 0.002) c.u = want;
      if (c.u > 0.001 && !live.shotCam) {
        const sight = live.hookSight;
        const end = laserEnd ?? (sight && live.playT - sight.t < 0.3 ? { x: sight.x, y: sight.y, z: sight.z } : null);
        const ad = aimDirection(live.yaw, live.aimPitch);
        const pose = grappleCamPose({ x: live.x, y: live.y, z: live.z }, live.yaw, end, ad);
        T.eye.set(pose.eye.x, pose.eye.y, pose.eye.z);
        const gy = heightAt(T.eye.x, T.eye.z) + 1.5;
        if (T.eye.y < gy) T.eye.y = gy;
        T.look.set(pose.look.x, pose.look.y, pose.look.z);
        if (!c.hasLook) {
          c.look.copy(T.look);
          c.hasLook = true;
        }
        // follow the laser smoothly
        c.look.lerp(T.look, 1 - Math.exp(-cdt * 9));
        // ease the blend so it starts and ends gently
        const e = c.u * c.u * (3 - 2 * c.u);
        T.basePos.copy(camera.position);
        T.baseQ.copy(camera.quaternion);
        camera.position.lerpVectors(T.basePos, T.eye, e);
        camera.lookAt(c.look);
        T.q.copy(camera.quaternion);
        camera.quaternion.copy(T.baseQ).slerp(T.q, e);
        camera.updateMatrixWorld();
      } else if (c.u <= 0.001) {
        c.hasLook = false;
      }
    } catch {
      /* keep the frame alive if a missing matrix or a tagged mesh is mid-unmount */
    }
  }, 1);

  return (
    <>
      <mesh ref={laser} visible={false}>
        <cylinderGeometry args={[0.045, 0.045, 1, 6]} />
        <meshBasicMaterial ref={laserMat} color={GRAPPLE_GRAY} transparent opacity={0.95} depthWrite={false} toneMapped={false} />
      </mesh>
      <instancedMesh ref={links} args={[linkGeo, undefined, MAX_LINKS]} visible={false} frustumCulled={false} castShadow>
        <meshStandardMaterial color="#c9ced8" metalness={0.55} roughness={0.38} />
      </instancedMesh>
      <group ref={tip} visible={false}>
        <GrappleHead />
      </group>
      <instancedMesh ref={sparks} args={[sparkGeo, undefined, MAX_SPARKS]} visible={false} frustumCulled={false}>
        <meshBasicMaterial color="#ffd35a" toneMapped={false} />
      </instancedMesh>
      <mesh ref={flash} visible={false}>
        <circleGeometry args={[0.8, 14]} />
        <meshBasicMaterial ref={flashMat} color="#fff4c2" transparent opacity={0.9} depthWrite={false} depthTest={false} toneMapped={false} />
      </mesh>
    </>
  );
}

/**
 * Run 424 (Payton): a big, clear metal grappling hook with four curved prongs. Built along +Z (the chain runs
 * back along -Z to the hand; the prongs reach forward and curl outward).
 */
/**
 * Run 426 (Payton): a slim four-prong metal grappling hook. Built along +Z (the chain runs back along -Z to the
 * hand). Each prong is one continuous tube that leaves the collar, sweeps out and curls back to a point.
 */
/**
 * Run 429 ARROW_TIP (Payton, Dec 9): the end of the grapple is something that sticks, like the tip of an arrow.
 * A slim light-steel broadhead: two crossed flat blades tapering to a sharp point, with small barbs at the back,
 * on a thin ferrule and a small eye ring where the braided chain attaches. Built along +Z (point at the front).
 */
function broadheadShape() {
  const sh = new THREE.Shape();
  // outline in (across, along) — along = +Z after rotation
  sh.moveTo(0, 0.52); // point
  sh.lineTo(0.1, 0.12); // right edge down to the widest part
  sh.lineTo(0.135, -0.1); // small barb sticking out and back
  sh.lineTo(0.04, -0.02); // barb notch
  sh.lineTo(0.032, -0.1);
  sh.lineTo(-0.032, -0.1);
  sh.lineTo(-0.04, -0.02);
  sh.lineTo(-0.135, -0.1); // left barb
  sh.lineTo(-0.1, 0.12);
  sh.closePath();
  return sh;
}
function GrappleHead() {
  const blade = useMemo(() => {
    const g = new THREE.ExtrudeGeometry(broadheadShape(), { depth: 0.018, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 1 });
    g.translate(0, 0, -0.009);
    // shape's +y -> +z
    g.rotateX(Math.PI / 2);
    return g;
  }, []);
  const steel = <meshLambertMaterial color="#e2e6ee" side={THREE.DoubleSide} />;
  return (
    <group scale={0.95}>
      {/* eye ring where the chain attaches */}
      <mesh position={[0, 0, -0.5]} rotation={[0, Math.PI / 2, 0]}>
        <torusGeometry args={[0.055, 0.018, 6, 12]} />
        <meshLambertMaterial color="#c9ced8" />
      </mesh>
      {/* thin ferrule / shaft */}
      <mesh position={[0, 0, -0.22]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.03, 0.034, 0.56, 8]} />
        <meshLambertMaterial color="#d8dce4" />
      </mesh>
      <mesh geometry={blade}>{steel}</mesh>
      <mesh geometry={blade} rotation={[0, 0, Math.PI / 2]}>{steel}</mesh>
    </group>
  );
}

/** Hook posts: a wooden post with a red-and-white bullseye, so there's always wood to aim at in the open. */
export function HookPosts() {
  return (
    <>
      <HookOverhangs />
      {HOOK_POSTS.map((p) => {
        const y = heightAt(p.x, p.z);
        return (
          <group key={`${p.x},${p.z}`} position={[p.x, y, p.z]} userData={{ grapple: "wood" }}>
            <mesh position={[0, 1.1, 0]} castShadow>
              <cylinderGeometry args={[0.22, 0.26, 2.2, 8]} />
              <meshLambertMaterial color="#8a5a32" />
            </mesh>
            {[0, Math.PI / 2, Math.PI, -Math.PI / 2].map((a) => (
              <group key={a} rotation={[0, a, 0]}>
                <mesh position={[0, 1.3, 0.225]}>
                  <circleGeometry args={[0.2, 16]} />
                  <meshLambertMaterial color="#f4f0e4" />
                </mesh>
                <mesh position={[0, 1.3, 0.228]}>
                  <ringGeometry args={[0.08, 0.14, 16]} />
                  <meshLambertMaterial color="#c42a2a" />
                </mesh>
              </group>
            ))}
          </group>
        );
      })}
    </>
  );
}

/** Run 433 HOOK_OVERHANGS: wooden deck on four posts, with a wooden bullseye board standing on the front lip. */
export function HookOverhangs() {
  return (
    <>
      {HOOK_OVERHANGS.map((o) => {
        const gy = heightAt(o.x, o.z);
        const top = o.deck;
        const wood = <meshLambertMaterial color="#8a5a32" />;
        const plank = <meshLambertMaterial color="#a9703f" />;
        const posts: [number, number][] = [
          [-o.hx + 0.25, -o.hz + 0.25],
          [o.hx - 0.25, -o.hz + 0.25],
          [-o.hx + 0.25, o.hz - 0.25],
          [o.hx - 0.25, o.hz - 0.25],
        ];
        return (
          <group key={o.id} position={[o.x, gy, o.z]} rotation={[0, o.yaw, 0]}>
            {posts.map(([px, pz], i) => (
              <mesh key={i} position={[px, top / 2 - 0.1, pz]} castShadow>
                <cylinderGeometry args={[0.16, 0.2, top - 0.2, 7]} />
                {wood}
              </mesh>
            ))}
            {/* deck */}
            <mesh position={[0, top - 0.1, 0]} castShadow receiveShadow>
              <boxGeometry args={[o.hx * 2, 0.2, o.hz * 2]} />
              {plank}
            </mesh>
            {/* Run 437: solid look from below and from the side: fascia boards round the deck edge, plank seams on top. */}
            {[-1, 1].map((sz) => (
              <mesh key={`fz${sz}`} position={[0, top - 0.43, sz * (o.hz - 0.05)]}>
                <boxGeometry args={[o.hx * 2, 0.46, 0.1]} />
                {wood}
              </mesh>
            ))}
            {[-1, 1].map((sx) => (
              <mesh key={`fx${sx}`} position={[sx * (o.hx - 0.05), top - 0.43, 0]}>
                <boxGeometry args={[0.1, 0.46, o.hz * 2]} />
                {wood}
              </mesh>
            ))}
            {[-5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5].map((k) => (
              <mesh key={`pl${k}`} position={[(k * o.hx * 2) / 12, top + 0.005, 0]}>
                <boxGeometry args={[0.04, 0.012, o.hz * 2 - 0.12]} />
                <meshLambertMaterial color="#6f4524" />
              </mesh>
            ))}
            {/* railing on the back and both sides, and a low rail either side of the bullseye on the front lip */}
            {([
              [-o.hx + 0.1, -o.hz + 0.1], [o.hx - 0.1, -o.hz + 0.1], [-o.hx + 0.1, o.hz - 0.1], [o.hx - 0.1, o.hz - 0.1],
              [0, -o.hz + 0.1], [-o.hx + 0.1, 0], [o.hx - 0.1, 0],
            ] as [number, number][]).map(([rx, rz], i) => (
              <mesh key={`rp${i}`} position={[rx, top + 0.55, rz]} castShadow>
                <boxGeometry args={[0.12, 1.1, 0.12]} />
                {wood}
              </mesh>
            ))}
            {[0.55, 1.0].map((ry) => (
              <group key={`rr${ry}`}>
                <mesh position={[0, top + ry, -o.hz + 0.1]}>
                  <boxGeometry args={[o.hx * 2 - 0.2, 0.08, 0.08]} />
                  {plank}
                </mesh>
                {[-1, 1].map((sx) => (
                  <mesh key={sx} position={[sx * (o.hx - 0.1), top + ry, 0]}>
                    <boxGeometry args={[0.08, 0.08, o.hz * 2 - 0.2]} />
                    {plank}
                  </mesh>
                ))}
                {ry < 0.8 && [-1, 1].map((sx) => (
                  <mesh key={`f${sx}`} position={[sx * ((o.hx - 0.1 + 0.75) / 2), top + ry, o.hz - 0.1]}>
                    <boxGeometry args={[o.hx - 0.1 - 0.75, 0.08, 0.08]} />
                    {plank}
                  </mesh>
                ))}
              </group>
            ))}
            {/* cross beams under the deck */}
            <mesh position={[0, top - 0.32, o.hz - 0.25]}>
              <boxGeometry args={[o.hx * 2, 0.18, 0.18]} />
              {wood}
            </mesh>
            <mesh position={[0, top - 0.32, -o.hz + 0.25]}>
              <boxGeometry args={[o.hx * 2, 0.18, 0.18]} />
              {wood}
            </mesh>
            {/* bullseye board on the front lip (local +z) */}
            <group position={[0, top + 0.55, o.hz - 0.08]} userData={{ grapple: "roof" }}>
              <mesh castShadow>
                <boxGeometry args={[1.1, 1.1, 0.12]} />
                {wood}
              </mesh>
              <mesh position={[0, 0, 0.065]}>
                <circleGeometry args={[0.46, 20]} />
                <meshLambertMaterial color="#f4f0e4" />
              </mesh>
              <mesh position={[0, 0, 0.07]}>
                <ringGeometry args={[0.28, 0.38, 20]} />
                <meshLambertMaterial color="#c42a2a" />
              </mesh>
              <mesh position={[0, 0, 0.075]}>
                <circleGeometry args={[0.13, 16]} />
                <meshLambertMaterial color="#c42a2a" />
              </mesh>
            </group>
          </group>
        );
      })}
    </>
  );
}

/** The hook in his hand (and on the item card): grip, drum and spike. */
export function HookModel({ scale = 1 }: { scale?: number }) {
  return (
    <group scale={scale}>
      <mesh position={[0, -0.04, 0]}>
        <boxGeometry args={[0.05, 0.14, 0.06]} />
        <meshLambertMaterial color="#6a3e22" />
      </mesh>
      <mesh position={[0, 0.06, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.055, 0.055, 0.08, 10]} />
        <meshStandardMaterial color="#8a8e98" metalness={0.8} roughness={0.35} />
      </mesh>
      <mesh position={[0, 0.17, 0]}>
        <coneGeometry args={[0.04, 0.14, 6]} />
        <meshStandardMaterial color="#c8ccd6" metalness={0.85} roughness={0.25} />
      </mesh>
    </group>
  );
}

// QA probe (brief 20 phase 9d): the live module's aim and temple targets (a dynamic import can load a second copy).
if (typeof window !== "undefined") (window as unknown as { __hookshot?: unknown }).__hookshot = { hookAim, fireHook, hookMovers, hookTargets, hookBonk, rings: () => templeHooks.length };
