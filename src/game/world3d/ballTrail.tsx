/**
 * Run 500 BALL_TRAIL (NUM-66): the bomb ("ball") leaves a streak trail like the sword's swing trail.
 * Shown while a bomb is held and he is moving, and while a thrown bomb flies or rolls; it fades as the bomb slows
 * and disappears when it stops. One pooled additive vertex-coloured ribbon mesh for the held bomb plus every live
 * bomb, fixed sample buffers, no per-frame allocations (iPad-safe).
 */
import { useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { live } from "./live";

const SLOTS = 11; // 0 = held bomb, 1..10 = live.bombs
const MAX = 14; // samples per trail
/** Longest trail (m). */
export const BALL_TRAIL_MAX_M = 1.8;
/** Below this speed (m/s) the trail is gone. */
export const BALL_TRAIL_STOP = 0.6;
/** At this speed (m/s) the trail is full strength. */
export const BALL_TRAIL_FULL = 5;

/** 0 when stopped, rising to 1 at BALL_TRAIL_FULL. */
export function ballTrailStrength(speed: number): number {
  if (!(speed > BALL_TRAIL_STOP)) return 0;
  return Math.min(1, (speed - BALL_TRAIL_STOP) / (BALL_TRAIL_FULL - BALL_TRAIL_STOP));
}

export function BallTrail() {
  const { scene, camera } = useThree();
  const buf = useMemo(
    () => ({
      xyz: Array.from({ length: SLOTS }, () => new Float32Array(MAX * 3)),
      // slot -> the bomb object it follows (bombs are spliced out of live.bombs, so indices shift)
      who: Array.from({ length: SLOTS }, () => null as object | null),
      n: new Int32Array(SLOTS),
      px: new Float32Array(SLOTS),
      py: new Float32Array(SLOTS),
      pz: new Float32Array(SLOTS),
      has: new Uint8Array(SLOTS),
      str: new Float32Array(SLOTS),
    }),
    [],
  );
  const held = useRef<THREE.Object3D[]>([]);
  const scan = useRef(0);
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    const verts = SLOTS * MAX * 2;
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(verts * 3), 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute("color", new THREE.BufferAttribute(new Float32Array(verts * 3), 3).setUsage(THREE.DynamicDrawUsage));
    const idx = new Uint16Array(SLOTS * (MAX - 1) * 6);
    g.setIndex(new THREE.BufferAttribute(idx, 1).setUsage(THREE.DynamicDrawUsage));
    g.setDrawRange(0, 0);
    return g;
  }, []);
  const tmp = useMemo(() => ({ p: new THREE.Vector3(), dir: new THREE.Vector3(), view: new THREE.Vector3(), side: new THREE.Vector3(), cam: new THREE.Vector3() }), []);

  useFrame((_, dtRaw) => {
    const dt = Math.min(0.1, dtRaw);
    if (dt <= 0) return;
    // find held-bomb groups now and then (cheap, not every frame)
    if (--scan.current <= 0) {
      scan.current = 30;
      held.current.length = 0;
      scene.traverse((o) => {
        if (o.name === "heroHeldBomb") held.current.push(o);
      });
    }
    const pos = geo.getAttribute("position") as THREE.BufferAttribute;
    const col = geo.getAttribute("color") as THREE.BufferAttribute;
    const idxAttr = geo.getIndex() as THREE.BufferAttribute;
    const idx = idxAttr.array as Uint16Array;
    camera.getWorldPosition(tmp.cam);
    let ic = 0;
    for (let s = 0; s < SLOTS; s++) {
      let active = false;
      let speed = 0;
      if (s === 0) {
        for (const h of held.current) {
          let vis = true;
          let q: THREE.Object3D | null = h;
          while (q) {
            if (!q.visible) { vis = false; break; }
            q = q.parent;
          }
          if (!vis) continue;
          h.getWorldPosition(tmp.p);
          active = true;
          break;
        }
      } else {
        // keep following the same bomb object even when earlier bombs are removed
        let b = buf.who[s] as (typeof live.bombs)[number] | null;
        if (b && (b.boom || !live.bombs.includes(b))) b = null;
        if (!b) {
          for (const o of live.bombs) {
            if (o.boom) continue;
            let taken = false;
            for (let k = 1; k < SLOTS; k++) if (k !== s && buf.who[k] === o) { taken = true; break; }
            if (!taken) { b = o; break; }
          }
          if (b !== buf.who[s]) {
            // new bomb in this slot: start its trail fresh
            buf.n[s] = 0;
            buf.has[s] = 0;
            buf.str[s] = 0;
          }
        }
        buf.who[s] = b;
        if (b) {
          tmp.p.set(b.x, b.y, b.z);
          active = true;
        }
      }
      const xyz = buf.xyz[s]!;
      let n = buf.n[s]!;
      if (active) {
        if (buf.has[s]) speed = Math.hypot(tmp.p.x - buf.px[s]!, tmp.p.y - buf.py[s]!, tmp.p.z - buf.pz[s]!) / dt;
        buf.px[s] = tmp.p.x;
        buf.py[s] = tmp.p.y;
        buf.pz[s] = tmp.p.z;
        buf.has[s] = 1;
        if (s === 0 && live.holding !== "bomb" && !live.bombCarry) speed = 0;
        const want = ballTrailStrength(speed);
        // rise quickly, fade gently as it slows
        buf.str[s] += (want - buf.str[s]!) * Math.min(1, dt * (want > buf.str[s]! ? 14 : 7));
        if (want > 0) {
          let add = n === 0;
          if (!add) {
            const j = (n - 1) * 3;
            add = (xyz[j]! - tmp.p.x) ** 2 + (xyz[j + 1]! - tmp.p.y) ** 2 + (xyz[j + 2]! - tmp.p.z) ** 2 > 0.0009;
          }
          if (add) {
            if (n === MAX) {
              xyz.copyWithin(0, 3);
              n--;
            }
            xyz[n * 3] = tmp.p.x;
            xyz[n * 3 + 1] = tmp.p.y;
            xyz[n * 3 + 2] = tmp.p.z;
            n++;
          }
        }
      } else {
        buf.has[s] = 0;
        buf.str[s] = 0;
      }
      // tail catches up when slow / stopped / gone
      if ((!active || buf.str[s]! < 0.03) && n > 0) {
        xyz.copyWithin(0, 3);
        n--;
      }
      const distNewest = (i: number) => {
        const a = i * 3, b = (n - 1) * 3;
        return Math.hypot(xyz[a]! - xyz[b]!, xyz[a + 1]! - xyz[b + 1]!, xyz[a + 2]! - xyz[b + 2]!);
      };
      while (n > 1 && distNewest(0) > BALL_TRAIL_MAX_M) {
        xyz.copyWithin(0, 3);
        n--;
      }
      buf.n[s] = n;
      if (n < 2 || buf.str[s]! < 0.03) continue;
      const base = s * MAX * 2;
      const nb = (n - 1) * 3;
      for (let i = 0; i < n; i++) {
        const a = i * 3;
        const pa = Math.max(0, i - 1) * 3, qa = Math.min(n - 1, i + 1) * 3;
        tmp.dir.set(xyz[qa]! - xyz[pa]!, xyz[qa + 1]! - xyz[pa + 1]!, xyz[qa + 2]! - xyz[pa + 2]!);
        if (tmp.dir.lengthSq() < 1e-8) tmp.dir.set(0, 0, 1);
        tmp.view.set(tmp.cam.x - xyz[a]!, tmp.cam.y - xyz[a + 1]!, tmp.cam.z - xyz[a + 2]!);
        tmp.side.crossVectors(tmp.dir, tmp.view);
        if (tmp.side.lengthSq() < 1e-8) tmp.side.set(1, 0, 0);
        const f = Math.max(0, 1 - Math.hypot(xyz[a]! - xyz[nb]!, xyz[a + 1]! - xyz[nb + 1]!, xyz[a + 2]! - xyz[nb + 2]!) / BALL_TRAIL_MAX_M);
        tmp.side.normalize().multiplyScalar(0.09 * (0.25 + 0.75 * f));
        const bright = Math.pow(f, 0.9) * 0.85 * buf.str[s]!;
        const v = base + i * 2;
        pos.setXYZ(v, xyz[a]! - tmp.side.x, xyz[a + 1]! - tmp.side.y, xyz[a + 2]! - tmp.side.z);
        pos.setXYZ(v + 1, xyz[a]! + tmp.side.x, xyz[a + 1]! + tmp.side.y, xyz[a + 2]! + tmp.side.z);
        // warm white-gold head fading to orange, like the sword trail's steel ramp start
        col.setXYZ(v, bright, bright * (0.75 + 0.2 * f), bright * (0.35 + 0.45 * f));
        col.setXYZ(v + 1, bright, bright * (0.75 + 0.2 * f), bright * (0.35 + 0.45 * f));
      }
      for (let i = 0; i < n - 1; i++) {
        const a = base + i * 2;
        idx[ic++] = a;
        idx[ic++] = a + 1;
        idx[ic++] = a + 2;
        idx[ic++] = a + 1;
        idx[ic++] = a + 3;
        idx[ic++] = a + 2;
      }
    }
    const m = meshRef.current;
    geo.setDrawRange(0, ic);
    idxAttr.needsUpdate = true;
    pos.needsUpdate = true;
    col.needsUpdate = true;
    if (m) m.visible = ic > 0;
  });
  const meshRef = useRef<THREE.Mesh>(null);
  return (
    <mesh ref={meshRef} name="ballTrail" geometry={geo} visible={false} frustumCulled={false} renderOrder={996}>
      <meshBasicMaterial vertexColors transparent depthWrite={false} blending={THREE.AdditiveBlending} side={THREE.DoubleSide} toneMapped={false} />
    </mesh>
  );
}
