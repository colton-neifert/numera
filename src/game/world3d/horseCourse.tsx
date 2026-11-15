// Run 154 HORSE_JUMPS (brief 18): riding at a canter or faster toward a low fence, the horse jumps it by herself (no
// button); anything taller than she can clear (HURDLE_MAX) she won't try, and it stays solid. A jump course in the
// open meadow east of Oakstead Field: ride through the start flags and clear all six fences to the finish; the
// timer runs on the minigame overlay and the first clean round pays a small reward.
import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import * as THREE from "three";
import { sfx } from "../audio";
import { useGame } from "../store";
import { heightAt } from "./field";
import { live } from "./live";
import { fmtTime, registerMini } from "./minigame";

/** A fence line. Default runs along z (blocks motion in x); `alongX` runs along x (blocks motion in z). */
export type Hurdle = { x: number; z: number; half: number; h: number; course?: number; alongX?: boolean; maple?: boolean };
/** Course runs along +x. */
// Run 154 FIELD2: the course now lies inside the bigger Oakstead Field, east of the castle path.
export const COURSE = { x: 40, z: 60, len: 80 };
export const COURSE_FENCES = 6;
export const COURSE_PAR = 16;
export const COURSE_REWARD = 20;
/** Tallest fence the horse will jump by herself (m). */
export const HURDLE_MAX = 1.2;
export const HURDLES: Hurdle[] = [
  ...Array.from({ length: COURSE_FENCES }, (_, i) => ({ x: COURSE.x + 12 + i * 12.5, z: COURSE.z, half: 2.6, h: 0.9, course: i })),
  // A tall stone wall beside the course: too tall to jump, she stops.
  { x: COURSE.x + 36, z: COURSE.z + 9, half: 2.2, h: 1.9 },
  // The west paddock: four low rail fences (jumpable), a gap on the path side.
  ...paddock(-62, 62, 12, 10),
];

function paddock(cx: number, cz: number, hx: number, hz: number): Hurdle[] {
  return [
    { x: cx - hx, z: cz, half: hz, h: 0.9 },
    { x: cx + hx, z: cz - hz * 0.5 - 1.6, half: hz * 0.5 - 1.6, h: 0.9 },
    { x: cx + hx, z: cz + hz * 0.5 + 1.6, half: hz * 0.5 - 1.6, h: 0.9 },
    { x: cx, z: cz - hz, half: hx, h: 0.9, alongX: true },
    { x: cx, z: cz + hz, half: hx, h: 0.9, alongX: true },
  ];
}
/** Swap to the fence's frame: `u` across the fence line, `v` along it. */
const fr = (h: Hurdle, x: number, z: number) => (h.alongX ? { u: z - h.z, v: x - h.x } : { u: x - h.x, v: z - h.z });

/** Thickness each side of a fence line the horse (nose/rump) cannot enter unless airborne high enough. */
const PAD = 1.05;

/** Clamp a move (x0,z0)->(x1,z1) out of fences the body can't pass at `lift` m above the ground. Fences run along z. */
export function hurdleBlock(x0: number, z0: number, x1: number, z1: number, lift: number, pad = PAD, jumping = false) {
  let x = x1;
  // Committed to a fence jump: she carries over (the arc is sized to clear it).
  if (jumping) return { x, z: z1 };
  let z = z1;
  for (const h of HURDLES) {
    const p1 = fr(h, x, z);
    if (Math.abs(p1.v) > h.half + 0.3) continue;
    if (lift > h.h * 0.4 && h.h <= HURDLE_MAX) continue;
    const a = fr(h, x0, z0).u;
    const b = p1.u;
    // Coming from either side (a frame can start right on the pad line after the last clamp).
    let u = b;
    if (a <= -pad * 0.5 && b > -pad) u = Math.min(a, -pad);
    else if (a >= pad * 0.5 && b < pad) u = Math.max(a, pad);
    if (u !== b) {
      if (h.alongX) z = h.z + u;
      else x = h.x + u;
    }
  }
  return { x, z };
}

/** A fence she should jump now: ahead (1.0..3.0 m past the nose line), low enough, and she is moving at speed. */
export function hurdleAhead(x: number, z: number, yaw: number, speed: number) {
  if (speed < 5) return null;
  const fx = -Math.sin(yaw);
  const fz = -Math.cos(yaw);
  for (const h of HURDLES) {
    if (h.h > HURDLE_MAX) continue;
    const fu = h.alongX ? fz : fx;
    const fv = h.alongX ? fx : fz;
    if (Math.abs(fu) < 0.35) continue; // riding along the fence, not at it
    const p = fr(h, x, z);
    const t = -p.u / fu; // distance along heading to the fence line
    if (t < 1.0 || t > 3.0) continue;
    if (Math.abs(p.v + fv * t) > h.half) continue;
    return h;
  }
  return null;
}

/** The fence the last automatic jump was for (she may touch down just past its line). */
export const lastJumped: { h: Hurdle | null } = { h: null };

type Run = { t: number; cleared: Set<number>; done: boolean; endT: number; cancel?: boolean };
const run: { cur: Run | null; prevX: number } = { cur: null, prevX: NaN };

registerMini({
  id: "horse-course",
  hud: () => {
    const r = run.cur;
    if (!r) return null;
    return {
      title: "Jump course",
      info: r.done ? `Finished in ${fmtTime(r.t)} · fences ${r.cleared.size}/${COURSE_FENCES}` : `${fmtTime(r.t)} · fences ${r.cleared.size}/${COURSE_FENCES}`,
    };
  },
  cancel: () => {
    run.cur = null;
  },
});

/** Course tick from the scene (timer, fences cleared, start/finish lines). */
function stepCourse(dt: number) {
  const r = run.cur;
  const px = run.prevX;
  run.prevX = live.x;
  const inLane = Math.abs(live.z - COURSE.z) < 4.5;
  if (!r) {
    if (live.mounted && inLane && Number.isFinite(px) && px < COURSE.x && live.x >= COURSE.x) {
      run.cur = { t: 0, cleared: new Set(), done: false, endT: 0 };
      sfx.ok();
      live.banner = "Jump course! Ride at the fences: she jumps them herself.";
      live.bannerMs = 2600;
    }
    return;
  }
  if (r.done) {
    r.endT += dt;
    if (r.endT > 4) run.cur = null;
    return;
  }
  r.t += dt;
  if (!live.mounted || live.house || r.t > 90 || Math.abs(live.z - COURSE.z) > 30) {
    run.cur = null;
    return;
  }
  const lift = live.y - heightAt(live.x, live.z);
  for (const h of HURDLES) {
    if (h.course === undefined || r.cleared.has(h.course)) continue;
    if (Number.isFinite(px) && px < h.x && live.x >= h.x && Math.abs(live.z - h.z) < h.half && (lift > 0.3 || lastJumped.h === h)) {
      r.cleared.add(h.course);
      sfx.coin();
    }
  }
  if (Number.isFinite(px) && px < COURSE.x + COURSE.len && live.x >= COURSE.x + COURSE.len && inLane) {
    r.done = true;
    const clean = r.cleared.size === COURSE_FENCES;
    const st = useGame.getState();
    if (clean && !(st.quests ?? {}).horseCourse) {
      st.setQuest("horseCourse", 1);
      useGame.setState({ coins: st.coins + COURSE_REWARD });
      live.banner = `Clean round in ${fmtTime(r.t)}! +${COURSE_REWARD} coins`;
      sfx.secretFound();
    } else live.banner = clean ? `Clean round in ${fmtTime(r.t)}${r.t < COURSE_PAR ? " — under par!" : ""}` : `Finished: ${r.cleared.size}/${COURSE_FENCES} fences cleared`;
    live.bannerMs = 3000;
  }
}

const WOOD = new THREE.MeshStandardMaterial({ color: "#8a6440", flatShading: true });
const STONE = new THREE.MeshStandardMaterial({ color: "#8d8a80", flatShading: true });
const FLAG = new THREE.MeshStandardMaterial({ color: "#d84a3a", flatShading: true, side: THREE.DoubleSide });

function Fence({ h }: { h: Hurdle }) {
  const y = heightAt(h.x, h.z);
  if (h.h > HURDLE_MAX)
    return (
      <mesh position={[h.x, y + h.h / 2, h.z]} material={STONE} castShadow>
        <boxGeometry args={[0.6, h.h, h.half * 2]} />
      </mesh>
    );
  return (
    <group position={[h.x, y, h.z]} rotation={[0, h.alongX ? Math.PI / 2 : 0, 0]}>
      {[-h.half, h.half].map((s) => (
        <mesh key={s} position={[0, h.h / 2 + 0.05, s]} material={WOOD} castShadow>
          <boxGeometry args={[0.16, h.h + 0.1, 0.16]} />
        </mesh>
      ))}
      {[0.38, 0.82].map((u) => (
        <mesh key={u} position={[0, h.h * u, 0]} material={WOOD} castShadow>
          <boxGeometry args={[0.1, 0.12, h.half * 2]} />
        </mesh>
      ))}
    </group>
  );
}

function Flags({ x }: { x: number }) {
  return (
    <>
      {[-4.6, 4.6].map((s) => {
        const z = COURSE.z + s;
        const y = heightAt(x, z);
        return (
          <group key={s} position={[x, y, z]}>
            <mesh position={[0, 1.4, 0]} material={WOOD}>
              <cylinderGeometry args={[0.06, 0.06, 2.8, 6]} />
            </mesh>
            <mesh position={[0.4, 2.45, 0]} material={FLAG}>
              <planeGeometry args={[0.8, 0.5]} />
            </mesh>
          </group>
        );
      })}
    </>
  );
}

export function HorseCourse() {
  const vis = useRef<THREE.Group>(null);
  useFrame((_, dt0) => {
    stepCourse(Math.min(0.1, dt0));
    if (vis.current) vis.current.visible = Math.hypot(live.x - (COURSE.x + COURSE.len / 2), live.z - COURSE.z) < 240;
  });
  return (
    <group ref={vis}>
      {HURDLES.filter((h) => !h.maple).map((h, i) => (
        <Fence key={i} h={h} />
      ))}
      <Flags x={COURSE.x} />
      <Flags x={COURSE.x + COURSE.len} />
    </group>
  );
}
