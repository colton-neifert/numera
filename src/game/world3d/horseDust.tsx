import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { live } from "./live";
import { heightAt } from "./field";
import { horseDustRate, horseGround } from "./horseCall";
import { applyDustTint } from "./dustTint";

/**
 * Run 397 HORSE_TROT_IN: dust kicked up by Bramble's hooves on dry ground (called or ridden). One instanced draw,
 * max 18 soft puffs, Lambert, no lights, no shadows (iPad-safe, same recipe as the bike's dust).
 */
const MAX = 18;
const LIFE = 0.9;
const _m = new THREE.Matrix4();
const _p = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _s = new THREE.Vector3();

export function HorseDust() {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const puffs = useMemo(() => Array.from({ length: MAX }, () => ({ t: 1, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, s: 1 })), []);
  const prev = useRef<{ x: number; z: number } | null>(null);
  const acc = useRef(0);
  const next = useRef(0);
  const spd = useRef(0);
  const geo = useMemo(() => new THREE.IcosahedronGeometry(0.42, 1), []);
  const mat = useMemo(() => new THREE.MeshLambertMaterial({ color: "#e6d8b8", transparent: true, opacity: 0.36, emissive: "#5a4a32", depthWrite: false }), []);
  useFrame((_, dtRaw) => {
    const im = mesh.current;
    if (!im) return;
    const dt = Math.min(dtRaw, 0.05);
    const hx = live.horseX;
    const hz = live.horseZ;
    const riding = live.mounted && live.rideKind !== "bike";
    if (hx == null || hz == null || live.house || live.dungeon || live.paused || (live.mounted && !riding)) {
      prev.current = null;
      im.visible = false;
      return;
    }
    if (prev.current && dt > 0) {
      const v = Math.hypot(hx - prev.current.x, hz - prev.current.z) / dt;
      // A warp/teleport is not a gallop.
      spd.current += ((v > 40 ? 0 : v) - spd.current) * Math.min(1, dt * 8);
    }
    const dx = prev.current ? hx - prev.current.x : 0;
    const dz = prev.current ? hz - prev.current.z : 0;
    prev.current = { x: hx, z: hz };
    const ground = horseGround(hx, hz);
    applyDustTint(mat, hx, hz);
    acc.current += horseDustRate(spd.current, ground) * dt;
    const dl = Math.hypot(dx, dz) || 1;
    const bx = -dx / dl; // backwards, away from where she is going
    const bz = -dz / dl;
    const gy = riding ? live.y : heightAt(hx, hz);
    while (acc.current >= 1) {
      acc.current -= 1;
      const p = puffs[next.current]!;
      next.current = (next.current + 1) % MAX;
      const side = (Math.random() - 0.5) * 0.9;
      const back = 0.5 + Math.random() * 0.9;
      p.t = 0;
      p.x = hx + bx * back + bz * side;
      p.y = gy + 0.12;
      p.z = hz + bz * back - bx * side;
      p.vx = bx * (1.2 + Math.random()) + bz * side;
      p.vy = 0.9 + Math.random() * 0.8;
      p.vz = bz * (1.2 + Math.random()) - bx * side;
      p.s = 0.7 + Math.random() * 0.6;
    }
    let shown = 0;
    for (const p of puffs) {
      if (p.t >= 1) continue;
      p.t += dt / LIFE;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.vx *= 1 - dt * 2.4;
      p.vz *= 1 - dt * 2.4;
      p.vy *= 1 - dt * 1.6;
      const k = Math.sin(Math.PI * Math.min(1, p.t)) * (0.5 + p.t) * p.s;
      if (k <= 0.01) continue;
      _s.set(k, k * 0.8, k);
      _m.compose(_p.set(p.x, p.y, p.z), _q, _s);
      im.setMatrixAt(shown++, _m);
    }
    im.count = shown;
    im.visible = shown > 0;
    if (shown) im.instanceMatrix.needsUpdate = true;
  });
  return <instancedMesh ref={mesh} args={[geo, mat, MAX]} frustumCulled={false} visible={false} />;
}
