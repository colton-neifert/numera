// Run 157 CHICKENS (Payton: "they do not look like real chickens", and bigger): one shared low-poly hen, about
// knee-to-thigh high on the hero. Red comb and wattle, plump round body and breast, short neck, small beak,
// upturned tail feathers, teardrop wings, thin yellow legs with toes. Three colours: white, brown, speckled.
// Animation: head bobs with each step, pecks, looks round, scratches with a foot, flaps.
import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { lamb } from "./mats";

export type HenLook = "white" | "brown" | "speckled";
export const henLookFor = (n: number): HenLook => (["white", "brown", "speckled"] as const)[Math.abs(Math.round(n * 7)) % 3]!;
/** Driven by the owner each frame (from henBrain or its own logic). */
export type HenPose = { peck: number; look: number; flap: number; moving: number };
/** Collision / pick-up radius that matches the bigger hen. */
export const HEN_R = 0.8;
export const HEN_REACH = 1.7;
/** Model is built ~0.6 m tall; this lifts it to knee-to-thigh on the hero. */
const HEN_SCALE = 1.4;

const COLORS: Record<HenLook, { body: string; breast: string; wing: string; tail: string; spot?: string }> = {
  white: { body: "#f6f1e6", breast: "#fbf8f0", wing: "#ece4d2", tail: "#e6dcc6" },
  brown: { body: "#a85a2a", breast: "#c0743a", wing: "#8a4620", tail: "#2a2e22" },
  speckled: { body: "#d9d3c3", breast: "#e6e0d0", wing: "#b8b0a0", tail: "#3a3a38", spot: "#3a3632" },
};
const RED = "#d22a2a";
const BEAK = "#e8b030";
const LEG = "#e8c040";

export function ChickenModel({ look, pose, seed = 0 }: { look: HenLook; pose: HenPose; seed?: number }) {
  const c = COLORS[look];
  const body = useRef<THREE.Group>(null);
  const head = useRef<THREE.Group>(null);
  const wl = useRef<THREE.Group>(null);
  const wr = useRef<THREE.Group>(null);
  const ll = useRef<THREE.Group>(null);
  const lr = useRef<THREE.Group>(null);
  const tail = useRef<THREE.Group>(null);
  const st = useRef({ step: seed, scratchT: 3 + (seed % 4), scratch: 0, side: 1 });
  const spots = useMemo(() => {
    if (!c.spot) return [];
    const out: [number, number, number][] = [];
    for (let i = 0; i < 22; i++) {
      const a = (i * 2.399) % (Math.PI * 2);
      const y = -0.8 + ((i * 0.37) % 1.6);
      const r = Math.sqrt(1 - y * y * 0.5);
      out.push([Math.cos(a) * 0.17 * r, 0.3 + y * 0.12, Math.sin(a) * 0.21 * r]);
    }
    return out;
  }, [c.spot]);
  useFrame(({ clock }, dt0) => {
    const dt = Math.min(dt0, 0.1);
    const s = st.current;
    const mv = Math.min(1, pose.moving);
    s.step += dt * (6 + mv * 8) * (mv > 0.05 ? 1 : 0);
    // Scratch the ground now and then while standing (one foot rakes back twice).
    if (mv < 0.05 && pose.peck < 0.1) {
      s.scratchT -= dt;
      if (s.scratchT <= 0) {
        s.scratch = 0.9;
        s.side = -s.side;
        s.scratchT = 4 + ((seed * 13 + clock.elapsedTime) % 5);
      }
    }
    s.scratch = Math.max(0, s.scratch - dt);
    const walk = Math.sin(s.step);
    const rake = s.scratch > 0 ? Math.sin((0.9 - s.scratch) * 14) : 0;
    if (ll.current) ll.current.rotation.x = walk * 0.55 * mv + (s.side > 0 ? rake * 0.9 : 0);
    if (lr.current) lr.current.rotation.x = -walk * 0.55 * mv + (s.side < 0 ? rake * 0.9 : 0);
    if (head.current) {
      // Head-bob: thrust forward then hold, once per step.
      const bob = mv > 0.05 ? Math.max(0, Math.sin(s.step * 2)) * 0.05 * mv : 0;
      head.current.position.z = 0.14 + bob;
      head.current.rotation.x = pose.peck * 1.05;
      head.current.rotation.y = pose.look + (s.scratch > 0 ? -0.4 : 0);
    }
    if (body.current) {
      body.current.rotation.x = pose.peck * 0.25 - (s.scratch > 0 ? 0.08 : 0);
      body.current.rotation.z = walk * 0.05 * mv;
    }
    const f = pose.flap;
    const flap = f > 0.02 ? Math.sin(clock.elapsedTime * (10 + f * 20) + seed) * (0.2 + f * 1.0) + f * 0.5 : 0;
    if (wl.current) wl.current.rotation.z = flap;
    if (wr.current) wr.current.rotation.z = -flap;
    if (tail.current) tail.current.rotation.x = -0.15 + Math.sin(clock.elapsedTime * 1.3 + seed) * 0.04 + f * 0.2;
  });
  return (
    <group scale={HEN_SCALE}>
      <group ref={body}>
        {/* Plump body, a rounder breast in front. */}
        <mesh position={[0, 0.31, -0.02]} scale={[0.86, 0.8, 1.12]} castShadow>
          <icosahedronGeometry args={[0.2, 1]} />
          {lamb(c.body)}
        </mesh>
        <mesh position={[0, 0.3, 0.11]} scale={[0.9, 1, 0.9]} castShadow>
          <icosahedronGeometry args={[0.145, 1]} />
          {lamb(c.breast)}
        </mesh>
        {spots.map((p, i) => (
          <mesh key={i} position={p}>
            <icosahedronGeometry args={[0.022, 0]} />
            {lamb(c.spot!)}
          </mesh>
        ))}
        {/* Upturned tail fan. */}
        <group ref={tail} position={[0, 0.38, -0.2]}>
          {[-0.32, 0, 0.32].map((r, i) => (
            <mesh key={i} position={[r * 0.12, 0.08, -0.03]} rotation={[-0.55, 0, r]} scale={[0.55, 1, 0.22]} castShadow>
              <coneGeometry args={[0.09, 0.26, 5]} />
              {lamb(c.tail)}
            </mesh>
          ))}
        </group>
        {/* Teardrop wings, hinged at the top so they can flap. */}
        {[
          [wl, -1],
          [wr, 1],
        ].map(([ref, sd]) => (
          <group key={sd as number} ref={ref as React.RefObject<THREE.Group>} position={[(sd as number) * 0.155, 0.38, -0.02]}>
            <mesh position={[(sd as number) * 0.02, -0.07, -0.02]} rotation={[0.35, 0, 0]} scale={[0.28, 0.62, 1]} castShadow>
              <icosahedronGeometry args={[0.15, 1]} />
              {lamb(c.wing)}
            </mesh>
          </group>
        ))}
        {/* Short neck and head on a pivot (peck = pitch, look = yaw). */}
        <group ref={head} position={[0, 0.4, 0.14]}>
          <mesh position={[0, 0.04, 0]} rotation={[0.3, 0, 0]}>
            <cylinderGeometry args={[0.06, 0.08, 0.12, 7]} />
            {lamb(c.body)}
          </mesh>
          <mesh position={[0, 0.13, 0.03]} castShadow>
            <icosahedronGeometry args={[0.085, 1]} />
            {lamb(c.body)}
          </mesh>
          <mesh position={[0, 0.12, 0.12]} rotation={[Math.PI / 2 + 0.15, 0, 0]}>
            <coneGeometry args={[0.024, 0.07, 4]} />
            {lamb(BEAK)}
          </mesh>
          {/* Comb: three red lobes along the crown. */}
          {[
            [-0.02, 0.215, 0.045],
            [0.005, 0.228, 0.01],
            [0, 0.215, -0.03],
          ].map((p, i) => (
            <mesh key={i} position={p as [number, number, number]} scale={[0.6, 1, 1]}>
              <icosahedronGeometry args={[0.032, 0]} />
              {lamb(RED)}
            </mesh>
          ))}
          {/* Wattle under the beak. */}
          {[-0.016, 0.016].map((x) => (
            <mesh key={x} position={[x, 0.065, 0.1]} scale={[0.7, 1.4, 0.7]}>
              <icosahedronGeometry args={[0.022, 0]} />
              {lamb(RED)}
            </mesh>
          ))}
          {[-1, 1].map((sd) => (
            <group key={sd}>
              <mesh position={[sd * 0.07, 0.145, 0.06]}>
                <sphereGeometry args={[0.014, 5, 4]} />
                <meshBasicMaterial color="#141010" />
              </mesh>
              <mesh position={[sd * 0.072, 0.11, 0.055]} scale={[0.4, 1, 1]}>
                <icosahedronGeometry args={[0.018, 0]} />
                {lamb(RED)}
              </mesh>
            </group>
          ))}
        </group>
      </group>
      {/* Thin yellow legs with three toes forward and one back; hinged at the hip for walking and scratching. */}
      {[
        [ll, -1],
        [lr, 1],
      ].map(([ref, sd]) => (
        <group key={`l${sd}`} ref={ref as React.RefObject<THREE.Group>} position={[(sd as number) * 0.06, 0.19, 0.0]}>
          <mesh position={[0, -0.09, 0]}>
            <cylinderGeometry args={[0.012, 0.014, 0.19, 5]} />
            {lamb(LEG)}
          </mesh>
          {[-0.45, 0, 0.45].map((a) => (
            <mesh key={a} position={[Math.sin(a) * 0.035, -0.183, Math.cos(a) * 0.035]} rotation={[Math.PI / 2, 0, -a]}>
              <cylinderGeometry args={[0.007, 0.007, 0.075, 4]} />
              {lamb(LEG)}
            </mesh>
          ))}
          <mesh position={[0, -0.183, -0.025]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.007, 0.007, 0.045, 4]} />
            {lamb(LEG)}
          </mesh>
        </group>
      ))}
    </group>
  );
}
