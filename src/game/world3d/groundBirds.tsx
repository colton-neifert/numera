import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { heightAt, POND } from "./field";
import { live } from "./live";
import { sfx } from "../audio";
import { collideHouses } from "./house";
import { collideVillage } from "./village";
import { collideKeep } from "./meadowArt";

// A few small birds pecking on open ground that take off when the hero comes close (never walk walls:
// they only ever sit on terrain, hop a little, or fly up and away). One shared geometry set, ~6 tiny groups.
const CANDIDATES: [number, number][] = [
  [22, -50],
  [4, -70],
  [30, -36],
  [-20, -60],
  [40, -70],
  [-30, -130],
  [36, -92],
  // Run 114: one more group out on the open east green, where the meadow had none (the three above that pass
  // the open-ground test all sit round Oakstead).
  [60, -30],
  [62, 4],
];
/** Open ground only: no house, wall, palisade or keep within 3 m, away from the pond, not on a steep slope. */
function open(x: number, z: number) {
  if (Math.hypot(x - POND.x, z - POND.z) < 14) return false;
  for (let a = 0; a < 8; a++) {
    const px = x + Math.cos(a) * 3;
    const pz = z + Math.sin(a) * 3;
    for (const h of [collideHouses(px, pz, "meadow"), collideVillage(px, pz), collideKeep(px, pz)]) if (h && Math.hypot(h.x - px, h.z - pz) > 0.01) return false;
  }
  return Math.abs(heightAt(x + 1, z) - heightAt(x - 1, z)) < 0.6 && Math.abs(heightAt(x, z + 1) - heightAt(x, z - 1)) < 0.6;
}
const PER = 3;
type Bird = { hx: number; hz: number; x: number; y: number; z: number; vx: number; vy: number; vz: number; state: 0 | 1 | 2; t: number; yaw: number };

const BODY = new THREE.SphereGeometry(0.09, 6, 4);
const WING = new THREE.PlaneGeometry(0.16, 0.07);
WING.translate(0.08, 0, 0);
const MAT = new THREE.MeshLambertMaterial({ color: "#6a5240" });
const WMAT = new THREE.MeshLambertMaterial({ color: "#4a3a2e", side: THREE.DoubleSide });

export const birdSpots = () => {
  const ok = CANDIDATES.filter(([x, z]) => open(x, z));
  const green = ok.filter(([x]) => x >= 55);
  return [...ok.filter(([x]) => x < 55).slice(0, 3), ...green.slice(0, 1)];
};

export function GroundBirds() {
  const birds = useRef<Bird[]>(
    birdSpots().flatMap(([fx, fz], f) =>
      Array.from({ length: PER }, (_, i) => {
        const a = f * 2.1 + i * 2.3;
        const hx = fx + Math.cos(a) * 1.2;
        const hz = fz + Math.sin(a) * 1.2;
        return { hx, hz, x: hx, y: 0, z: hz, vx: 0, vy: 0, vz: 0, state: 0 as 0 | 1 | 2, t: Math.random() * 3, yaw: a };
      }),
    ).filter((b) => Math.hypot(b.hx - POND.x, b.hz - POND.z) > 12),
  );
  const refs = useRef<(THREE.Group | null)[]>([]);
  const wings = useRef<(THREE.Mesh | null)[]>([]);
  useFrame((_, rawDt) => {
    const dt = Math.min(0.05, rawDt);
    const hide = Boolean(live.house || live.dungeon);
    const scare = live.mounted ? 12 : Math.abs(live.speed) > 9 ? 8.5 : 5.5;
    let flushed = false;
    birds.current.forEach((b, i) => {
      const g = refs.current[i];
      if (!g) return;
      g.visible = !hide && b.state !== 2;
      b.t += dt;
      const dh = Math.hypot(live.x - b.x, live.z - b.z);
      if (b.state === 0) {
        const gy = heightAt(b.x, b.z);
        // Peck and the odd short hop around its spot.
        const peck = Math.max(0, Math.sin(b.t * 5 + i)) ** 6;
        if (Math.sin(b.t * 0.9 + i * 1.7) > 0.985) {
          b.yaw += (Math.random() - 0.5) * 1.6;
          b.x = b.hx + Math.cos(b.yaw) * 0.4;
          b.z = b.hz + Math.sin(b.yaw) * 0.4;
        }
        b.y = gy + 0.09;
        g.rotation.set(peck * 0.7, b.yaw, 0);
        if (dh < scare && !hide) {
          b.state = 1;
          b.t = 0;
          const n = dh || 1;
          const spread = (i % 3 - 1) * 0.5;
          b.vx = ((b.x - live.x) / n) * 5 + spread;
          b.vz = ((b.z - live.z) / n) * 5 - spread;
          b.vy = 4.2 + (i % 2) * 0.8;
          b.yaw = Math.atan2(b.vx, b.vz);
          flushed = true;
        }
      } else if (b.state === 1) {
        b.x += b.vx * dt;
        b.z += b.vz * dt;
        b.y += b.vy * dt;
        b.vy = Math.max(1.4, b.vy - dt * 1.2);
        b.vx *= 1 + dt * 0.4;
        b.vz *= 1 + dt * 0.4;
        g.rotation.set(-0.35, b.yaw, 0);
        if (b.t > 5) {
          b.state = 2;
          b.t = 0;
        }
      } else if (b.t > 25 && Math.hypot(live.x - b.hx, live.z - b.hz) > 40) {
        b.state = 0;
        b.t = 0;
        b.x = b.hx;
        b.z = b.hz;
      }
      g.position.set(b.x, b.y, b.z);
      const flap = b.state === 1 ? Math.sin(b.t * 38) * 0.9 : 0.05;
      const wl = wings.current[i * 2];
      const wr = wings.current[i * 2 + 1];
      if (wl) wl.rotation.z = flap;
      if (wr) wr.rotation.z = -flap;
    });
    if (flushed) sfx.rustle();
  });
  return (
    <group>
      {birds.current.map((b, i) => (
        <group key={i} ref={(el) => void (refs.current[i] = el)}>
          <mesh geometry={BODY} material={MAT} scale={[0.8, 0.75, 1.25]} />
          <mesh geometry={BODY} material={MAT} position={[0, 0.06, 0.1]} scale={0.55} />
          <mesh ref={(el) => void (wings.current[i * 2] = el)} geometry={WING} material={WMAT} position={[0.04, 0.03, 0]} rotation={[Math.PI / 2, 0, 0]} />
          <mesh ref={(el) => void (wings.current[i * 2 + 1] = el)} geometry={WING} material={WMAT} position={[-0.04, 0.03, 0]} rotation={[Math.PI / 2, Math.PI, 0]} />
        </group>
      ))}
    </group>
  );
}
