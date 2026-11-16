import { useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { live } from "./live";
import { sfx } from "../audio";
import { heightAt, ROCKS, treeSolids } from "./field";
import { INNER_TREES, WALL_TREES } from "./forestPocket";

/**
 * Run 152 GRAPPLE / Run 177 HOOK_LASER (Payton): the grapple hook. While it's out a red laser leaves the hook tip
 * and ends in a small bright dot (gold on wood/rings). Open air past 22 m: no laser. Fire: the hook flies out
 * (22 m). It sticks only to wood (tree trunks and the wooden hook posts) and pulls you there. On anything else it
 * clinks and comes back. An enemy in the way is hit.
 */
export const HOOK_RANGE = 22;
/** Wooden target posts (bullseye) in the meadow: across the east stream and by the home field. */
export const HOOK_POSTS = [
  { x: 86, z: 4 },
  { x: 86, z: 18 },
  { x: 62, z: 34 },
];
const WOOD_KEYS = ["grove", "broad", "hush"];
const AIM_Y = 1.25;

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
export function fieldRings(): FieldRing[] {
  return [...fieldRingSets.values()];
}
const RING_PREFIX = "ring:";
function fieldRingFor(mover: string | null | undefined): FieldRing | null {
  if (!mover || !mover.startsWith(RING_PREFIX)) return null;
  return fieldRingSets.get(mover.slice(RING_PREFIX.length)) ?? null;
}
const templeHookSets = new Map<string, { x: number; z: number }[]>();
let templeHooks: { x: number; z: number }[] = [];
/** Each temple room registers its rings under its own key (null removes them). */
export function setTempleHooks(key: string, list: { x: number; z: number }[] | null) {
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

/** First solid along the aim (2D ray), the foe in the way (if nearer), else the end of the range. */
export function hookAim(): { x: number; z: number; d: number; wood: boolean; foe: string | null; mover: string | null } {
  let yaw = live.yaw;
  const lk = live.lock as { x?: number; z?: number } | null;
  if (lk && typeof lk.x === "number" && typeof lk.z === "number") yaw = Math.atan2(-(lk.x - live.x), -(lk.z - live.z));
  else if (live.dungeon || hookMovers.list.length) yaw = ringAssist(yaw, live.x, live.z, [...templeHooks, ...hookMovers.list]);
  else if (fieldRingSets.size) yaw = ringAssist(yaw, live.x, live.z, [...fieldRingSets.values()]); // run 235: iPad-friendly aim
  const fx = -Math.sin(yaw);
  const fz = -Math.cos(yaw);
  let best = HOOK_RANGE;
  let wood = false;
  let mover: string | null = null;
  for (const c of solidsNear(live.x, live.z)) {
    const ox = c.x - live.x;
    const oz = c.z - live.z;
    const along = ox * fx + oz * fz;
    if (along <= 0.2) continue;
    const perp2 = ox * ox + oz * oz - along * along;
    if (perp2 > c.r * c.r) continue;
    const hit = along - Math.sqrt(c.r * c.r - perp2);
    if (hit > 0.2 && hit < best) {
      best = hit;
      wood = c.wood;
      mover = c.mover ?? null;
    }
  }
  let foe: string | null = null;
  for (const [id, p] of Object.entries(live.foeTrack)) {
    const ox = p.x - live.x;
    const oz = p.z - live.z;
    const along = ox * fx + oz * fz;
    if (along <= 0.3 || along > best) continue;
    if (ox * ox + oz * oz - along * along > 0.8 * 0.8) continue;
    best = along;
    foe = id;
    wood = false;
    mover = null;
  }
  return { x: live.x + fx * best, z: live.z + fz * best, d: best, wood, foe, mover };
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
  const a = hookAim();
  live.hook = { phase: "out", t: 0, x: a.x, z: a.z, d: a.d, wood: a.wood, foe: a.foe, tip: 0, y0: live.y, mover: a.mover };
  sfx.throw();
}

/** Each frame. Returns a foe id to strike once (the hook reached it). */
export function tickHook(dt: number): string | null {
  const h = live.hook;
  if (!h) return null;
  h.t += dt;
  let strike: string | null = null;
  if (h.phase === "out") {
    h.tip = Math.min(h.d, h.tip + dt * 34);
    if (h.tip >= h.d) {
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
        sfx.block();
      }
    }
  } else if (h.phase === "pull") {
    const dx = h.x - live.x;
    const dz = h.z - live.z;
    const d = Math.hypot(dx, dz);
    const stop = 0.95;
    const step = Math.min(Math.max(0, d - stop), dt * 20);
    live.x += (dx / (d || 1)) * step;
    live.z += (dz / (d || 1)) * step;
    // Brief 20 phase 9d/e: carried level at the height he fired from (OoT-style), so a pull over water doesn't drop
    // him in short of a ledge he could never climb from the water.
    live.y = Math.max(heightAt(live.x, live.z), h.y0 ?? live.y, live.y);
    live.speed = 0;
    h.tip = Math.hypot(h.x - live.x, h.z - live.z);
    if (d - stop < 0.02 || h.t > 3) {
      live.hook = null;
      return null;
    }
  } else {
    h.tip = Math.max(0, h.tip - dt * 40);
    if (h.tip <= 0) live.hook = null;
  }
  return strike;
}

/** Laser + dot while the hook is out and idle; chain + hook head while it flies. */
export function HookFx() {
  const laser = useRef<THREE.Mesh>(null);
  const dot = useRef<THREE.Mesh>(null);
  const dotMat = useRef<THREE.MeshBasicMaterial>(null);
  const chain = useRef<THREE.Mesh>(null);
  const tip = useRef<THREE.Group>(null);
  const v = new THREE.Vector3();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const { scene } = useThree();
  const tipObj = useRef<THREE.Object3D | null>(null);
  const from = new THREE.Vector3();
  useFrame(() => {
    if (!laser.current || !dot.current || !dotMat.current || !chain.current || !tip.current) return;
    const out = live.holding === "hook" && !live.itemsAway && !live.mounted && !live.swim;
    const h = live.hook;
    const y0 = live.y + AIM_Y;
    // 3D: from the hand to the target at its own ground height (slopes don't bury the laser).
    const span = (mesh: THREE.Object3D, x1: number, z1: number, len: number) => {
      const full = Math.hypot(x1 - live.x, z1 - live.z) || 1;
      const u = Math.min(1, len / full);
      const y1 = fieldRingFor(h?.mover)?.y ?? heightAt(x1, z1) + AIM_Y;
      v.set((x1 - live.x) * u, (y1 - y0) * u, (z1 - live.z) * u);
      const l = v.length();
      mesh.position.set(live.x + v.x * 0.5, y0 + v.y * 0.5, live.z + v.z * 0.5);
      q.setFromUnitVectors(up, v.clone().normalize());
      mesh.quaternion.copy(q);
      mesh.scale.set(1, Math.max(0.01, l), 1);
      return { x: live.x + v.x, y: y0 + v.y, z: live.z + v.z };
    };
    chain.current.visible = Boolean(h);
    tip.current.visible = Boolean(h);
    // Run 177 HOOK_LASER: laser starts at the hook tip (fallback: shoulder aim if tip missing), ends in a small
    // bright dot; open air out to 22 m = no laser/dot. Gold lock on wood/rings; red otherwise.
    let show = false;
    if (out && !h) {
      const a = hookAim();
      const hit = a.wood || a.mover !== null || a.foe !== null || a.d < HOOK_RANGE - 0.01;
      if (!tipObj.current || !tipObj.current.parent) tipObj.current = scene.getObjectByName("heroHookTip") ?? null;
      if (hit) {
        if (tipObj.current) tipObj.current.getWorldPosition(from);
        else {
          const fx = -Math.sin(live.yaw), fz = -Math.cos(live.yaw);
          from.set(live.x + fx * 0.55, live.y + AIM_Y + 0.12, live.z + fz * 0.55);
        }
        const y1 = fieldRingFor(a.mover)?.y ?? heightAt(a.x, a.z) + AIM_Y; // run 235: aim up at a high Field ring
        v.set(a.x - from.x, y1 - from.y, a.z - from.z);
        const l = v.length();
        if (l > 0.05) {
          show = true;
          laser.current.position.set(from.x + v.x * 0.5, from.y + v.y * 0.5, from.z + v.z * 0.5);
          q.setFromUnitVectors(up, v.clone().normalize());
          laser.current.quaternion.copy(q);
          laser.current.scale.set(1, l, 1);
          const lock = a.wood || a.mover !== null;
          dot.current.position.set(a.x, y1, a.z);
          dot.current.scale.setScalar(lock ? 1.65 : 1.15);
          dotMat.current.color.set(lock ? "#ffd040" : "#ff2a2a");
        }
      }
    }
    laser.current.visible = show;
    dot.current.visible = show;
    if (h) {
      const e = span(chain.current, h.x, h.z, h.tip);
      tip.current.position.set(e.x, e.y, e.z);
      tip.current.rotation.set(0, Math.atan2(h.x - live.x, h.z - live.z), 0);
    }
  });
  return (
    <>
      <mesh ref={laser} visible={false}>
        <cylinderGeometry args={[0.014, 0.014, 1, 6]} />
        <meshBasicMaterial color="#ff1a1a" transparent opacity={0.92} depthWrite={false} toneMapped={false} />
      </mesh>
      <mesh ref={dot} visible={false}>
        <sphereGeometry args={[0.065, 10, 8]} />
        <meshBasicMaterial ref={dotMat} color="#ff2a2a" toneMapped={false} />
      </mesh>
      <mesh ref={chain} visible={false}>
        <cylinderGeometry args={[0.018, 0.018, 1, 5]} />
        <meshStandardMaterial color="#8a8e98" metalness={0.8} roughness={0.35} />
      </mesh>
      <group ref={tip} visible={false}>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <coneGeometry args={[0.07, 0.24, 6]} />
          <meshStandardMaterial color="#c8ccd6" metalness={0.85} roughness={0.25} />
        </mesh>
        {[-1, 1].map((s) => (
          <mesh key={s} position={[s * 0.07, 0, -0.06]} rotation={[0, 0, s * 0.6]}>
            <boxGeometry args={[0.03, 0.12, 0.03]} />
            <meshStandardMaterial color="#c8ccd6" metalness={0.85} roughness={0.25} />
          </mesh>
        ))}
      </group>
    </>
  );
}

/** Hook posts: a wooden post with a red-and-white bullseye, so there's always wood to aim at in the open. */
export function HookPosts() {
  return (
    <>
      {HOOK_POSTS.map((p) => {
        const y = heightAt(p.x, p.z);
        return (
          <group key={`${p.x},${p.z}`} position={[p.x, y, p.z]}>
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
if (typeof window !== "undefined") (window as unknown as { __hookshot?: unknown }).__hookshot = { hookAim, fireHook, hookMovers, rings: () => templeHooks.length };
