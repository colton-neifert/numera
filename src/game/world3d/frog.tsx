/**
 * Run 271: the GIANT FROG, Reed Crypt's boss — redesigned as a scary swamp monster (Payton: the old
 * balloon/googly-eye look was "dumb and goofy"). Same fight rules as every temple warden; only the body
 * changed (templeBoss.tsx). Built facing +z and turned round (foes face -z here).
 * Poses: tell/hiss/yell = crouches low and the dark-veined throat sac inflates (a croak/tongue is coming);
 * swipe = big forward hop with a long tongue lash; sit/lean = flops flat on his belly, tired and gulping;
 * guard = hunkers down with eyes squeezed to slits; hurt = wobbles his horned head. Walking is a slow squat-and-hop.
 * No sphere or box primitives — lathes, cones, cylinders, tubes and octahedrons only.
 */
import { useRef, type MutableRefObject } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { FangPose, FighterAct } from "./n64";

export const FROG_NAME = "Giant Frog";
export const FROG_TIP =
  "That's the Giant Frog! His throat puffs up big right before a long tongue lash and a hop. Hop out of the way, then hit him when he flops down to catch his breath.";

const SKIN = "#2a5334";
const SKIN_MID = "#35643d";
const SKIN_DARK = "#173225";
const MOSS = "#3d6a38";
const TEAL = "#1a4a4c";
const TEAL_DEEP = "#0e2f32";
const BELLY = "#4a5a30";
const THROAT = "#3a4a2c";
const VEIN = "#1a2418";
const CLAW = "#1a1610";
const TOOTH = "#d8d0b4";
const TONGUE = "#7a3050";
const TONGUE_TIP = "#5a2040";
const EYE_GLOW = "#c6f020";
const EYE_CORE = "#f7ff8a";
const EYE_DARK = "#0a1208";

const v2 = (x: number, y: number) => new THREE.Vector2(x, y);
const v3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

const BODY_PTS = [v2(0.2, 0.05), v2(0.72, 0.18), v2(0.98, 0.48), v2(1.05, 0.82), v2(0.88, 1.12), v2(0.52, 1.32), v2(0.12, 1.42)];
const BELLY_PTS = [v2(0.12, 0.0), v2(0.55, 0.08), v2(0.7, 0.32), v2(0.62, 0.62), v2(0.28, 0.82), v2(0.05, 0.9)];
const HEAD_PTS = [v2(0.12, 0.0), v2(0.55, 0.08), v2(0.72, 0.32), v2(0.68, 0.58), v2(0.42, 0.78), v2(0.1, 0.88)];
const SNOUT_PTS = [v2(0.08, 0.0), v2(0.38, 0.05), v2(0.42, 0.28), v2(0.28, 0.52), v2(0.08, 0.7), v2(0.02, 0.78)];
const THROAT_PTS = [v2(0.08, 0.0), v2(0.28, -0.08), v2(0.48, -0.28), v2(0.52, -0.52), v2(0.38, -0.72), v2(0.12, -0.82), v2(0.0, -0.86)];

function makeThroatGeo() {
  const g = new THREE.LatheGeometry(THROAT_PTS, 14);
  g.rotateX(0.55);
  g.translate(0, -0.02, 0.18);
  return g;
}
const THROAT_GEO = makeThroatGeo();

function makeVein(pts: [number, number, number][], r = 0.022) {
  const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => v3(...p))), 10, r, 5, false);
  g.rotateX(0.55);
  g.translate(0, -0.02, 0.18);
  return g;
}
const VEIN_GEOS = [
  makeVein([[-0.1, -0.06, 0.42], [-0.28, -0.28, 0.4], [-0.3, -0.52, 0.22], [-0.12, -0.74, 0.08]], 0.022),
  makeVein([[0.1, -0.06, 0.42], [0.28, -0.28, 0.4], [0.3, -0.52, 0.22], [0.12, -0.74, 0.08]], 0.022),
  makeVein([[0, -0.04, 0.48], [0, -0.3, 0.5], [0, -0.55, 0.28], [0, -0.8, 0.0]], 0.026),
  makeVein([[-0.18, -0.1, 0.36], [-0.36, -0.38, 0.12], [-0.22, -0.7, -0.02]], 0.016),
  makeVein([[0.18, -0.1, 0.36], [0.36, -0.38, 0.12], [0.22, -0.7, -0.02]], 0.016),
];

export function GiantFrog({ pose = "walk", poseRef, act, seed = 0 }: { pose?: FangPose; poseRef?: MutableRefObject<FangPose>; act?: FighterAct; seed?: number }) {
  const root = useRef<THREE.Group>(null);
  const body = useRef<THREE.Group>(null);
  const throat = useRef<THREE.Group>(null);
  const tongue = useRef<THREE.Group>(null);
  const jaw = useRef<THREE.Group>(null);
  const eyeL = useRef<THREE.Mesh>(null);
  const eyeR = useRef<THREE.Mesh>(null);
  const legR = useRef<THREE.Group>(null);
  const legL = useRef<THREE.Group>(null);
  const feel = useRef({ phase: seed * 0.9, puff: 0, lash: 0, flop: 0, guard: 0, wob: 0 });

  useFrame((_, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05);
    const f = feel.current;
    const now = poseRef?.current ?? pose;
    const stride = now === "chase" || now === "gallop" ? 6 : now === "walk" || now === "swipe" ? 3.5 : now === "tell" || now === "hiss" || now === "yell" ? 10 : 1.4;
    f.phase += dt * stride;
    const warn = now === "tell" || now === "hiss" || now === "yell";
    const tired = now === "sit" || now === "lean";
    const ease = (v: number, to: number, k: number) => v + (to - v) * Math.min(1, dt * k);
    f.puff = ease(f.puff, warn ? 1 : 0, 8);
    f.lash = ease(f.lash, now === "swipe" ? 1 : 0, 16);
    f.flop = ease(f.flop, tired ? 1 : 0, 6);
    f.guard = ease(f.guard, now === "guard" ? 1 : 0, 8);
    f.wob = act === "hurt" ? 1 : ease(f.wob, 0, 9);
    const t = f.phase;
    const hopping = stride > 3 && !warn;
    const hop = hopping ? Math.max(0, Math.sin(t)) : 0;
    if (root.current) {
      root.current.position.y = hop * 0.55 - f.flop * 0.25 - f.puff * 0.12 - f.guard * 0.15;
      root.current.rotation.z = Math.sin(t * 32) * 0.08 * f.wob;
      root.current.scale.set(1 + f.flop * 0.12, 1 - f.flop * 0.3 - f.guard * 0.15, 1 + f.flop * 0.12);
    }
    if (body.current) body.current.rotation.x = -hop * 0.25 + f.lash * 0.25 + f.puff * 0.1;
    if (throat.current) {
      const s = 0.62 + f.puff * 1.15 + Math.sin(t * 1.4) * 0.04 + (tired ? Math.max(0, Math.sin(t * 5)) * 0.2 : 0);
      throat.current.scale.set(s * 1.05, s, s * 1.15);
    }
    if (tongue.current) tongue.current.scale.set(1, 1, 0.02 + f.lash * 1);
    if (jaw.current) jaw.current.rotation.x = 0.12 + f.puff * 0.28 + f.lash * 0.4 + (tired ? 0.18 : 0);
    const blink = f.guard > 0.5 ? 0.22 : 1;
    if (eyeL.current) eyeL.current.scale.set(1, blink, 1);
    if (eyeR.current) eyeR.current.scale.set(1, blink, 1);
    if (legR.current) legR.current.rotation.x = hop * 0.7 - f.flop * 0.4;
    if (legL.current) legL.current.rotation.x = hop * 0.7 - f.flop * 0.4;
  });

  const web = (spread: number, len: number, color: string) => (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, len * 0.28]} scale={[spread, len, 1]}>
      <circleGeometry args={[0.5, 5]} />
      <meshLambertMaterial color={color} side={THREE.DoubleSide} transparent opacity={0.88} />
    </mesh>
  );
  const toes = (spread: number, len: number, claws: number) => (
    <>
      {Array.from({ length: claws }, (_, i) => {
        const a = -spread + (claws === 1 ? 0 : (i / (claws - 1)) * spread * 2);
        return (
          <group key={i} rotation={[0.15, a, 0]} position={[Math.sin(a) * 0.12, 0.02, 0.12]}>
            <mesh position={[0, 0, len * 0.35]} rotation={[Math.PI / 2, 0, 0]} castShadow>
              <coneGeometry args={[0.07, len, 6]} />
              <meshLambertMaterial color={SKIN_DARK} />
            </mesh>
            <mesh position={[0, -0.01, len * 0.72]} rotation={[Math.PI / 2, 0, 0]} castShadow>
              <coneGeometry args={[0.035, 0.22, 5]} />
              <meshLambertMaterial color={CLAW} />
            </mesh>
          </group>
        );
      })}
    </>
  );
  const rearLeg = (side: 1 | -1, ref: typeof legR) => (
    <group ref={ref} position={[side * 0.82, 0.62, -0.45]}>
      <mesh position={[side * 0.12, 0.05, -0.15]} rotation={[0.5, 0, side * 0.25]} castShadow>
        <cylinderGeometry args={[0.32, 0.42, 0.85, 8]} />
        <meshLambertMaterial color={SKIN_DARK} />
      </mesh>
      <mesh position={[side * 0.22, -0.28, 0.22]} rotation={[1.15, 0, side * 0.1]} castShadow>
        <cylinderGeometry args={[0.18, 0.28, 0.7, 7]} />
        <meshLambertMaterial color={SKIN} />
      </mesh>
      <group position={[side * 0.22, -0.52, 0.58]} rotation={[0.1, side * 0.1, 0]}>
        <mesh rotation={[0, 0, 0]} scale={[1.15, 0.28, 1.35]} castShadow>
          <cylinderGeometry args={[0.28, 0.34, 0.22, 7]} />
          <meshLambertMaterial color={SKIN_MID} />
        </mesh>
        {web(1.15, 0.85, TEAL)}
        {toes(0.55, 0.55, 4)}
      </group>
    </group>
  );
  const arm = (side: 1 | -1) => (
    <group position={[side * 0.95, 0.55, 0.62]} rotation={[0.35, 0, side * 0.35]}>
      <mesh position={[0, -0.05, 0.05]} rotation={[0.6, 0, 0]} castShadow>
        <cylinderGeometry args={[0.16, 0.24, 0.55, 7]} />
        <meshLambertMaterial color={SKIN_DARK} />
      </mesh>
      <mesh position={[0, -0.28, 0.32]} rotation={[1.05, 0, 0]} castShadow>
        <cylinderGeometry args={[0.12, 0.18, 0.45, 7]} />
        <meshLambertMaterial color={SKIN} />
      </mesh>
      <group position={[0, -0.42, 0.55]} rotation={[0.15, side * 0.15, 0]}>
        <mesh scale={[1.1, 0.28, 1.15]} castShadow>
          <cylinderGeometry args={[0.2, 0.24, 0.18, 6]} />
          <meshLambertMaterial color={SKIN_MID} />
        </mesh>
        {web(0.95, 0.62, TEAL_DEEP)}
        {toes(0.48, 0.42, 3)}
      </group>
    </group>
  );
  const eye = (side: 1 | -1, ref: typeof eyeL) => (
    <group position={[side * 0.3, 0.4, 0.62]} rotation={[0.05, side * -0.18, 0]}>
      {/* deep socket under the brow — facing forward so the glow reads */}
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.15, 0.2, 0.18, 8]} />
        <meshLambertMaterial color={EYE_DARK} />
      </mesh>
      <mesh position={[0, 0.01, 0.08]} scale={[0.7, 1.15, 0.45]}>
        <octahedronGeometry args={[0.16, 0]} />
        <meshBasicMaterial color={EYE_GLOW} />
      </mesh>
      <mesh ref={ref} position={[0, 0.01, 0.11]} scale={[0.35, 1.35, 0.3]}>
        <octahedronGeometry args={[0.13, 0]} />
        <meshBasicMaterial color={EYE_CORE} />
      </mesh>
      <mesh position={[0, 0.01, 0.13]} scale={[0.12, 1.15, 0.18]}>
        <octahedronGeometry args={[0.1, 0]} />
        <meshBasicMaterial color={EYE_DARK} />
      </mesh>
    </group>
  );
  // dir 1 = hang down from the upper jaw; dir -1 = stick up from the lower jaw (cone defaults to +Y)
  const teeth = (y: number, z: number, dir: 1 | -1, n = 5, w = 0.42) =>
    Array.from({ length: n }, (_, i) => {
      const x = -w + (i / (n - 1)) * w * 2;
      const fang = i === 0 || i === n - 1;
      const h = fang ? 0.22 : 0.12;
      return (
        <mesh key={i} position={[x, y + dir * (h * 0.45), z]} rotation={[dir === 1 ? Math.PI : 0, 0, 0]} castShadow>
          <coneGeometry args={[fang ? 0.055 : 0.032, h, 5]} />
          <meshLambertMaterial color={TOOTH} />
        </mesh>
      );
    });

  const spines = [
    [0, 1.42, 0.35, 0.28, 0.55],
    [0, 1.5, 0.05, 0.32, 0.72],
    [0, 1.52, -0.28, 0.34, 0.82],
    [0, 1.46, -0.6, 0.3, 0.7],
    [0, 1.34, -0.9, 0.24, 0.52],
    [0, 1.18, -1.12, 0.18, 0.36],
    [-0.22, 1.32, -0.2, 0.16, 0.32],
    [0.22, 1.32, -0.2, 0.16, 0.32],
    [-0.28, 1.28, -0.55, 0.14, 0.28],
    [0.28, 1.28, -0.55, 0.14, 0.28],
  ] as const;

  return (
    <group rotation={[0, Math.PI, 0]}>
      <group ref={root}>
        {rearLeg(1, legR)}
        {rearLeg(-1, legL)}
        <group ref={body} position={[0, 0.12, 0]}>
          {/* squat, hunched swamp body — lathed, not a ball */}
          <mesh position={[0, 0.02, -0.08]} scale={[1.15, 1, 1.35]} rotation={[0.08, 0, 0]} castShadow>
            <latheGeometry args={[BODY_PTS, 14]} />
            <meshLambertMaterial color={SKIN} />
          </mesh>
          <mesh position={[0, 0.18, 0.42]} scale={[0.95, 0.95, 0.85]} rotation={[0.35, 0, 0]}>
            <latheGeometry args={[BELLY_PTS, 12]} />
            <meshLambertMaterial color={BELLY} />
          </mesh>
          {/* ridged warty / spiny back crest */}
          {spines.map((s, i) => (
            <mesh key={i} position={[s[0], s[1], s[2]]} rotation={[-0.35 - (s[2] < 0 ? 0.25 : 0), 0, 0]} castShadow>
              <coneGeometry args={[s[3], s[4], 6]} />
              <meshLambertMaterial color={i % 2 ? TEAL_DEEP : SKIN_DARK} />
            </mesh>
          ))}
          {/* mossy mottling on the back and flanks */}
          {[
            [-0.7, 1.05, -0.15, 0.18],
            [0.75, 1.0, -0.25, 0.2],
            [-0.55, 1.15, -0.7, 0.16],
            [0.5, 1.18, -0.85, 0.15],
            [0.15, 1.22, -1.05, 0.14],
            [-0.9, 0.75, 0.15, 0.14],
            [0.92, 0.72, 0.1, 0.14],
          ].map((p, i) => (
            <mesh key={i} position={[p[0], p[1], p[2]]} rotation={[0.8, i, 0.3]} castShadow>
              <coneGeometry args={[p[3], p[3] * 0.55, 6]} />
              <meshLambertMaterial color={i % 2 ? MOSS : TEAL} />
            </mesh>
          ))}
          {arm(1)}
          {arm(-1)}
          {/* head: heavy brow, horned snout, fang-lined jaw */}
          <group position={[0, 0.82, 0.7]}>
            <mesh position={[0, 0.12, 0.0]} scale={[1.2, 0.9, 1.0]} rotation={[0.12, 0, 0]} castShadow>
              <latheGeometry args={[HEAD_PTS, 14]} />
              <meshLambertMaterial color={SKIN_MID} />
            </mesh>
            {/* heavy brow shelf ABOVE the eyes, not covering them */}
            <mesh position={[0, 0.58, 0.4]} rotation={[1.05, 0, 0]} scale={[1.55, 0.7, 0.55]} castShadow>
              <cylinderGeometry args={[0.2, 0.28, 0.28, 8]} />
              <meshLambertMaterial color={SKIN_DARK} />
            </mesh>
            {[-1, 1].map((s) => (
              <mesh key={s} position={[s * 0.34, 0.64, 0.48]} rotation={[-0.85, s * 0.25, s * -0.2]} castShadow>
                <coneGeometry args={[0.1, 0.32, 6]} />
                <meshLambertMaterial color={SKIN_DARK} />
              </mesh>
            ))}
            {eye(1, eyeR)}
            {eye(-1, eyeL)}
            {/* rugged horned snout — short and LOW, so it does not hide the eyes */}
            <mesh position={[0, 0.16, 0.48]} rotation={[1.25, 0, 0]} scale={[1.05, 0.85, 0.7]} castShadow>
              <latheGeometry args={[SNOUT_PTS, 10]} />
              <meshLambertMaterial color={SKIN} />
            </mesh>
            {[-1, 1].map((s) => (
              <mesh key={`horn${s}`} position={[s * 0.14, 0.28, 0.78]} rotation={[-0.9, s * 0.15, 0]} castShadow>
                <coneGeometry args={[0.055, 0.2, 6]} />
                <meshLambertMaterial color={SKIN_DARK} />
              </mesh>
            ))}
            {/* dark mouth cavity under the snout */}
            <mesh position={[0, 0.08, 0.78]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.16, 0.22, 0.18, 8]} />
              <meshLambertMaterial color={EYE_DARK} />
            </mesh>
            {/* upper fangs hanging down from the jaw */}
            {teeth(0.16, 0.82, 1, 5, 0.38)}
            {/* lower jaw, opens on the tell and the lash */}
            <group ref={jaw} position={[0, 0.02, 0.48]}>
              <mesh position={[0, -0.1, 0.22]} rotation={[0.2, 0, 0]} scale={[1.2, 0.35, 0.95]} castShadow>
                <cylinderGeometry args={[0.2, 0.3, 0.5, 8]} />
                <meshLambertMaterial color={SKIN_DARK} />
              </mesh>
              {teeth(-0.02, 0.4, -1, 5, 0.34)}
            </group>
            {/* dark-veined throat sac under the jaw — inflates for the tell */}
            <group ref={throat} position={[0, -0.12, 0.42]}>
              <mesh geometry={THROAT_GEO} castShadow>
                <meshLambertMaterial color={THROAT} />
              </mesh>
              {VEIN_GEOS.map((g, i) => (
                <mesh key={i} geometry={g}>
                  <meshLambertMaterial color={VEIN} />
                </mesh>
              ))}
            </group>
            {/* tongue grows forward on the lash */}
            <group ref={tongue} position={[0, 0.06, 0.88]}>
              <mesh position={[0, 0, 1.15]} rotation={[Math.PI / 2, 0, 0]} castShadow>
                <cylinderGeometry args={[0.045, 0.09, 2.3, 8]} />
                <meshLambertMaterial color={TONGUE} />
              </mesh>
              <mesh position={[0, -0.01, 2.25]} rotation={[Math.PI / 2, 0, 0]}>
                <coneGeometry args={[0.08, 0.22, 6]} />
                <meshLambertMaterial color={TONGUE_TIP} />
              </mesh>
            </group>
          </group>
        </group>
      </group>
    </group>
  );
}
