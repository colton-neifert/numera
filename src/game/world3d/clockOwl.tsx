/**
 * Run 248 (night block): the GIANT ROBOT OWL, Clock Tower's boss (Payton: bloodless clockwork owl, not a Nintendo
 * owl). Brass-and-teal body of plates and gears: round clock-face eyes with ticking hands, a beak like a key, wings of
 * brass feather plates, a gear on the chest, wind-up key on the back, talon feet. Same fight rules as every temple
 * warden; only body, name and tip are new (templeBoss.tsx). Built facing +z and turned round (foes face -z here).
 * Poses: tell/hiss/yell = wings flare wide, eyes spin fast and it whirs; swipe = wings sweep forward; sit/lean = winds
 * down (sinks, eyes dim and stop, key slows); guard = wings folded in front; hurt = shudders with a rattle.
 */
import { useRef, type MutableRefObject } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { FangPose, FighterAct } from "./n64";

export const OWL_NAME = "Giant Robot Owl";
export const OWL_TIP =
  "That's the Giant Robot Owl! Its clock eyes spin fast and its wings flare right before it sweeps. Hop back, then hit it when it winds down and the eyes stop.";

const BRASS = "#c8913a";
const BRASS_DARK = "#8f6424";
const TEAL = "#3f8f95";
const CREAM = "#fff3d2";

function Gear({ r, teeth = 8, color = BRASS_DARK, thick = 0.06 }: { r: number; teeth?: number; color?: string; thick?: number }) {
  return (
    <group>
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[r, r, thick, 14]} />
        <meshLambertMaterial color={color} />
      </mesh>
      {Array.from({ length: teeth }, (_, i) => {
        const a = (i / teeth) * Math.PI * 2;
        return (
          <mesh key={i} position={[Math.cos(a) * r, Math.sin(a) * r, 0]} rotation={[0, 0, a]}>
            <boxGeometry args={[r * 0.35, r * 0.28, thick]} />
            <meshLambertMaterial color={color} />
          </mesh>
        );
      })}
    </group>
  );
}

export function GiantRobotOwl({ pose = "walk", poseRef, act, seed = 0 }: { pose?: FangPose; poseRef?: MutableRefObject<FangPose>; act?: FighterAct; seed?: number }) {
  const root = useRef<THREE.Group>(null);
  const body = useRef<THREE.Group>(null);
  const head = useRef<THREE.Group>(null);
  const wingR = useRef<THREE.Group>(null);
  const wingL = useRef<THREE.Group>(null);
  const handsR = useRef<THREE.Group>(null);
  const handsL = useRef<THREE.Group>(null);
  const key = useRef<THREE.Group>(null);
  const chest = useRef<THREE.Group>(null);
  const eyeMat = useRef<THREE.MeshBasicMaterial[]>([]);
  const feel = useRef({ phase: seed * 0.9, flare: 0, sweep: 0, down: 0, fold: 0, shake: 0, spin: 0 });

  useFrame((_, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05);
    const f = feel.current;
    const now = poseRef?.current ?? pose;
    const stride = now === "chase" || now === "gallop" ? 8 : now === "walk" || now === "swipe" ? 4.5 : now === "tell" || now === "hiss" || now === "yell" ? 16 : 1.4;
    f.phase += dt * stride;
    const warn = now === "tell" || now === "hiss" || now === "yell";
    const tired = now === "sit" || now === "lean";
    const ease = (v: number, to: number, k: number) => v + (to - v) * Math.min(1, dt * k);
    f.flare = ease(f.flare, warn ? 1 : 0, 10);
    f.sweep = ease(f.sweep, now === "swipe" ? 1 : 0, 15);
    f.down = ease(f.down, tired ? 1 : 0, 6);
    f.fold = ease(f.fold, now === "guard" ? 1 : 0, 8);
    f.shake = act === "hurt" ? 1 : ease(f.shake, 0, 9);
    f.spin += dt * (warn ? 14 : tired ? 0.1 : 1.5);
    const t = f.phase;
    const walking = stride > 3 && !warn;
    if (root.current) {
      root.current.position.y = -f.down * 0.35 + (walking ? Math.abs(Math.sin(t)) * 0.07 : Math.sin(t * 1.3) * 0.025);
      root.current.rotation.z = f.shake * Math.sin(t * 40) * 0.06;
    }
    if (body.current) body.current.rotation.x = f.sweep * 0.3 - f.flare * 0.12 + f.down * 0.18;
    if (head.current) {
      head.current.rotation.y = (walking ? Math.sin(t * 0.5) * 0.25 : Math.sin(t * 0.4) * 0.12) + f.shake * Math.sin(t * 36) * 0.25;
      head.current.rotation.z = f.down * 0.3;
      head.current.rotation.x = f.down * 0.25;
    }
    // wings hang from the shoulders; z swings them out, x sweeps them forward
    const flap = walking ? Math.sin(t) * 0.12 : 0;
    if (wingR.current) {
      wingR.current.rotation.z = -0.25 - f.flare * 1.0 - flap + f.down * 0.15 + f.fold * 0.45;
      wingR.current.rotation.x = -f.sweep * 1.5 - f.fold * 0.9;
      wingR.current.rotation.y = -f.fold * 0.8;
    }
    if (wingL.current) {
      wingL.current.rotation.z = 0.25 + f.flare * 1.0 + flap - f.down * 0.15 - f.fold * 0.45;
      wingL.current.rotation.x = -f.sweep * 1.5 - f.fold * 0.9;
      wingL.current.rotation.y = f.fold * 0.8;
    }
    if (handsR.current) handsR.current.rotation.z = -f.spin * 2;
    if (handsL.current) handsL.current.rotation.z = -f.spin * (warn ? -3 : 1);
    if (key.current) key.current.rotation.y = f.spin * 1.2;
    if (chest.current) chest.current.rotation.z = f.spin * 0.8;
    eyeMat.current.forEach((m) => m?.color.set(tired ? "#6a5a3a" : warn ? "#ffd0a0" : CREAM));
  });

  const wing = (side: 1 | -1, ref: typeof wingR) => (
    <group ref={ref} position={[side * 0.85, 0.9, 0]}>
      <mesh position={[side * 0.2, -0.1, 0]} scale={[1, 1, 0.5]} castShadow>
        <sphereGeometry args={[0.3, 10, 8]} />
        <meshLambertMaterial color={BRASS_DARK} />
      </mesh>
      {[0, 1, 2, 3, 4].map((i) => (
        <mesh key={i} position={[side * (0.12 + i * 0.07), -0.55 - i * 0.12, -0.02 - i * 0.015]} rotation={[0, 0, side * (0.05 + i * 0.05)]} castShadow>
          <boxGeometry args={[0.2, 1.0 - i * 0.05, 0.05]} />
          <meshLambertMaterial color={i % 2 ? BRASS : TEAL} />
        </mesh>
      ))}
    </group>
  );

  return (
    <group rotation={[0, Math.PI, 0]}>
      <group ref={root}>
        {/* talon feet */}
        {[-1, 1].map((s) => (
          <group key={s} position={[s * 0.35, 0.0, 0.05]}>
            <mesh position={[0, 0.3, 0]}>
              <cylinderGeometry args={[0.07, 0.09, 0.6, 7]} />
              <meshLambertMaterial color={BRASS_DARK} />
            </mesh>
            {[-0.18, 0, 0.18].map((x) => (
              <mesh key={x} position={[x, 0.04, 0.18]} rotation={[Math.PI / 2, 0, 0]}>
                <coneGeometry args={[0.055, 0.34, 6]} />
                <meshLambertMaterial color={BRASS} />
              </mesh>
            ))}
          </group>
        ))}
        <group ref={body} position={[0, 0.55, 0]}>
          {/* barrel body of brass with teal belly plates */}
          <mesh position={[0, 0.8, 0]} scale={[1.0, 1.25, 0.85]} castShadow>
            <sphereGeometry args={[0.85, 16, 12]} />
            <meshLambertMaterial color={BRASS} />
          </mesh>
          <mesh position={[0, 0.7, 0.38]} scale={[0.8, 1.0, 0.45]}>
            <sphereGeometry args={[0.8, 14, 10]} />
            <meshLambertMaterial color={TEAL} />
          </mesh>
          {[0.35, 0.65, 0.95].map((y) => (
            <mesh key={y} position={[0, y, 0.0]} scale={[1, 1, 0.9]}>
              <torusGeometry args={[0.8 - Math.abs(y - 0.7) * 0.2, 0.025, 6, 20]} />
              <meshLambertMaterial color={BRASS_DARK} />
            </mesh>
          ))}
          <group ref={chest} position={[0, 0.75, 0.74]}>
            <Gear r={0.2} color="#e8c070" />
          </group>
          {/* wind-up key on the back */}
          <group ref={key} position={[0, 0.9, -0.72]}>
            <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, -0.1]}>
              <cylinderGeometry args={[0.04, 0.04, 0.3, 6]} />
              <meshLambertMaterial color={BRASS_DARK} />
            </mesh>
            <mesh position={[0, 0, -0.28]} scale={[2.2, 0.8, 0.3]}>
              <sphereGeometry args={[0.16, 10, 8]} />
              <meshLambertMaterial color={BRASS} />
            </mesh>
          </group>
          {wing(1, wingR)}
          {wing(-1, wingL)}
          {/* head */}
          <group ref={head} position={[0, 2.05, 0.05]}>
            <mesh scale={[1.2, 0.9, 1.0]} castShadow>
              <sphereGeometry args={[0.5, 16, 12]} />
              <meshLambertMaterial color={BRASS} />
            </mesh>
            {/* ear tufts as little plates */}
            {[-1, 1].map((s) => (
              <mesh key={s} position={[s * 0.42, 0.45, 0]} rotation={[0, 0, s * -0.4]}>
                <coneGeometry args={[0.11, 0.38, 4]} />
                <meshLambertMaterial color={TEAL} />
              </mesh>
            ))}
            {/* round clock-face eyes with ticking hands */}
            {[-1, 1].map((s, i) => (
              <group key={s} position={[s * 0.25, 0.06, 0.4]}>
                <mesh rotation={[Math.PI / 2, 0, 0]}>
                  <cylinderGeometry args={[0.2, 0.2, 0.08, 16]} />
                  <meshLambertMaterial color={BRASS_DARK} />
                </mesh>
                <mesh position={[0, 0, 0.045]} rotation={[Math.PI / 2, 0, 0]}>
                  <cylinderGeometry args={[0.165, 0.165, 0.02, 16]} />
                  <meshBasicMaterial ref={(m) => { if (m) eyeMat.current[i] = m; }} color={CREAM} toneMapped={false} />
                </mesh>
                <group ref={s > 0 ? handsR : handsL} position={[0, 0, 0.07]}>
                  <mesh position={[0, 0.06, 0]}>
                    <boxGeometry args={[0.025, 0.13, 0.015]} />
                    <meshBasicMaterial color="#2a2018" />
                  </mesh>
                  <mesh position={[0.04, 0, 0]}>
                    <boxGeometry args={[0.08, 0.025, 0.015]} />
                    <meshBasicMaterial color="#2a2018" />
                  </mesh>
                </group>
                <mesh position={[0, 0.0, 0.085]}>
                  <sphereGeometry args={[0.025, 6, 5]} />
                  <meshBasicMaterial color="#2a2018" />
                </mesh>
              </group>
            ))}
            {/* key-shaped beak */}
            <mesh position={[0, -0.12, 0.55]} rotation={[Math.PI / 2, 0, 0]}>
              <coneGeometry args={[0.1, 0.26, 4]} />
              <meshLambertMaterial color="#f0c850" />
            </mesh>
          </group>
        </group>
      </group>
    </group>
  );
}
