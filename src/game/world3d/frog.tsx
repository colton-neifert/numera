/**
 * Run 273: the GIANT FROG, Reed Crypt's boss — a scary swamp-monster frog, now about 1.8× so he towers over the hero
 * (Payton: Run 271 "still needs work"). Same fight rules as every temple warden; only the body changed
 * (templeBoss.tsx). Built facing +z and turned round (foes face -z here).
 * Classic silhouette: wide flat head, bulging eye-bumps on top, huge wide mouth, squat body, big folded
 * back legs, clawed front arms. Eyes sit in the bumps as amber discs with a dark vertical slit.
 * Poses: tell/hiss/yell = crouches and the throat sac inflates (a croak/tongue is coming);
 * swipe = forward hop with a long tongue lash; sit/lean = flops flat, tired and gulping;
 * guard = hunkers with eyes squeezed to slits; hurt = wobbles his head. Walking is a slow squat-and-hop.
 * No sphere or box primitives — lathes, cones, cylinders, tubes and octahedrons only.
 */
import { useRef, type MutableRefObject } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { FangPose, FighterAct } from "./n64";
import { live } from "./live";

export const FROG_NAME = "Giant Frog";
export const FROG_TIP =
  "That's the Giant Frog! His throat puffs up big right before a long tongue lash and a hop. Hop out of the way, then hit him when he flops down to catch his breath.";

/** Run 272 was hero-sized; Payton asked to make him tower. Applied on the mesh; fight reach uses the same value. */
export const FROG_SCALE = 1.8;

const SKIN = "#3f7244";
const SKIN_MID = "#548a4c";
const SKIN_DARK = "#2c5434";
const MOSS = "#6a8f3e";
const TEAL = "#2f6a5a";
const SPOT = "#6b9a52";
const BELLY = "#c5c47a";
const THROAT = "#b3b060";
const VEIN = "#7a8c48";
const CLAW = "#2a261c";
const TOOTH = "#e8e0c4";
const TONGUE = "#9a4060";
const TONGUE_TIP = "#7a3050";
const EYE_GLOW = "#ffb024";
const EYE_CORE = "#ffe060";
const EYE_DARK = "#161208";

const v2 = (x: number, y: number) => new THREE.Vector2(x, y);
const v3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const _introP = new THREE.Vector3();

// squat, long toad body (lathed around Y, then stretched in Z)
const BODY_PTS = [v2(0.22, 0.02), v2(0.7, 0.12), v2(0.98, 0.32), v2(1.02, 0.58), v2(0.86, 0.82), v2(0.48, 0.98), v2(0.1, 1.06)];
const BELLY_PTS = [v2(0.1, 0.0), v2(0.52, 0.06), v2(0.7, 0.28), v2(0.6, 0.55), v2(0.28, 0.72), v2(0.04, 0.8)];
// wide, flat frog head
const HEAD_PTS = [v2(0.15, 0.0), v2(0.62, 0.05), v2(0.82, 0.16), v2(0.8, 0.3), v2(0.5, 0.4), v2(0.12, 0.46)];
// raised eye-bump dome that sits on top of the head
const DOME_PTS = [v2(0.08, 0.0), v2(0.26, 0.04), v2(0.28, 0.14), v2(0.2, 0.26), v2(0.08, 0.34), v2(0.0, 0.37)];
const SNOUT_PTS = [v2(0.06, 0.0), v2(0.32, 0.04), v2(0.36, 0.16), v2(0.22, 0.3), v2(0.06, 0.4), v2(0.0, 0.44)];
const THROAT_PTS = [v2(0.06, 0.0), v2(0.3, -0.06), v2(0.5, -0.22), v2(0.54, -0.46), v2(0.38, -0.66), v2(0.12, -0.76), v2(0.0, -0.8)];

function makeThroatGeo() {
  const g = new THREE.LatheGeometry(THROAT_PTS, 16);
  g.rotateX(0.7);
  g.translate(0, -0.02, 0.16);
  return g;
}
const THROAT_GEO = makeThroatGeo();

function makeVein(pts: [number, number, number][], r = 0.01) {
  const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => v3(...p))), 12, r, 5, false);
  g.rotateX(0.7);
  g.translate(0, -0.02, 0.16);
  return g;
}
// thin, soft veins that ride the sac — not black scribbles
const VEIN_GEOS = [
  makeVein([[0, -0.04, 0.46], [0.02, -0.28, 0.5], [0, -0.5, 0.28], [0, -0.72, 0.02]], 0.01),
  makeVein([[-0.08, -0.06, 0.4], [-0.24, -0.26, 0.38], [-0.22, -0.5, 0.16], [-0.08, -0.68, 0.0]], 0.008),
  makeVein([[0.08, -0.06, 0.4], [0.24, -0.26, 0.38], [0.22, -0.5, 0.16], [0.08, -0.68, 0.0]], 0.008),
];

export function GiantFrog({ pose = "walk", poseRef, act, seed = 0 }: { pose?: FangPose; poseRef?: MutableRefObject<FangPose>; act?: FighterAct; seed?: number }) {
  const root = useRef<THREE.Group>(null);
  const body = useRef<THREE.Group>(null);
  const throat = useRef<THREE.Group>(null);
  const tongue = useRef<THREE.Group>(null);
  const jaw = useRef<THREE.Group>(null);
  const eyeL = useRef<THREE.Group>(null);
  const eyeR = useRef<THREE.Group>(null);
  const legR = useRef<THREE.Group>(null);
  const legL = useRef<THREE.Group>(null);
  const wrap = useRef<THREE.Group>(null);
  const feel = useRef({ phase: seed * 0.9, puff: 0, lash: 0, flop: 0, guard: 0, wob: 0, intro: 2.1 });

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
      root.current.position.y = hop * 0.5 - f.flop * 0.18 - f.puff * 0.1 - f.guard * 0.12;
      root.current.rotation.z = Math.sin(t * 32) * 0.08 * f.wob;
      // milder flop so the frog still reads when tired
      root.current.scale.set(1 + f.flop * 0.08, 1 - f.flop * 0.18 - f.guard * 0.1, 1 + f.flop * 0.08);
    }
    if (body.current) body.current.rotation.x = -hop * 0.22 + f.lash * 0.22 + f.puff * 0.08;
    if (throat.current) {
      const s = 0.72 + f.puff * 1.45 + Math.sin(t * 1.4) * 0.04 + (tired ? Math.max(0, Math.sin(t * 5)) * 0.16 : 0);
      throat.current.scale.set(s * 1.08, s, s * 1.18);
    }
    if (tongue.current) tongue.current.scale.set(1, 1, 0.02 + f.lash * 1);
    if (jaw.current) jaw.current.rotation.x = 0.08 + f.puff * 0.16 + f.lash * 0.28 + (tired ? 0.12 : 0);
    const blink = f.guard > 0.5 ? 0.2 : 1;
    if (eyeL.current) eyeL.current.scale.set(1, blink, 1);
    if (eyeR.current) eyeR.current.scale.set(1, blink, 1);
    if (legR.current) legR.current.rotation.x = hop * 0.7 - f.flop * 0.35;
    if (legL.current) legL.current.rotation.x = hop * 0.7 - f.flop * 0.35;
    // Short intro: when the hero first comes close, frame a mid 3/4 from the hero's side so the bigger frog is fully in view.
    if (f.intro > 0 && wrap.current) {
      const p = wrap.current.getWorldPosition(_introP);
      const dx = live.x - p.x;
      const dz = live.z - p.z;
      const d = Math.hypot(dx, dz);
      if (d < 18) {
        f.intro -= dt;
        const inv = 1 / (d || 1);
        const ux = dx * inv;
        const uz = dz * inv;
        const sx = -uz;
        const sz = ux;
        live.shotCam = {
          x: p.x + ux * 11.2 + sx * 5.2,
          y: p.y + 4.8,
          z: p.z + uz * 11.2 + sz * 5.2,
          lx: p.x,
          ly: p.y + 2.15,
          lz: p.z,
        };
        if (f.intro <= 0) live.shotCam = null;
      }
    }
  });

  const web = (spread: number, len: number, color: string) => (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, len * 0.28]} scale={[spread, len, 1]}>
      <circleGeometry args={[0.5, 6]} />
      <meshLambertMaterial color={color} side={THREE.DoubleSide} transparent opacity={0.82} />
    </mesh>
  );
  const toes = (spread: number, len: number, claws: number) => (
    <>
      {Array.from({ length: claws }, (_, i) => {
        const a = -spread + (claws === 1 ? 0 : (i / (claws - 1)) * spread * 2);
        return (
          <group key={i} rotation={[0.12, a, 0]} position={[Math.sin(a) * 0.12, 0.02, 0.1]}>
            <mesh position={[0, 0, len * 0.32]} rotation={[Math.PI / 2, 0, 0]} castShadow>
              <coneGeometry args={[0.065, len, 6]} />
              <meshLambertMaterial color={SKIN_DARK} />
            </mesh>
            <mesh position={[0, -0.01, len * 0.68]} rotation={[Math.PI / 2, 0, 0]} castShadow>
              <coneGeometry args={[0.03, 0.18, 5]} />
              <meshLambertMaterial color={CLAW} />
            </mesh>
          </group>
        );
      })}
    </>
  );
  // big folded frog back-leg: thigh back, calf forward, huge webbed foot
  const rearLeg = (side: 1 | -1, ref: typeof legR) => (
    <group ref={ref} position={[side * 0.78, 0.58, -0.42]}>
      <mesh position={[side * 0.18, 0.02, -0.28]} rotation={[0.85, 0, side * 0.35]} castShadow>
        <cylinderGeometry args={[0.28, 0.4, 0.85, 10]} />
        <meshLambertMaterial color={SKIN_DARK} />
      </mesh>
      <mesh position={[side * 0.28, -0.22, 0.18]} rotation={[1.15, 0, side * 0.08]} castShadow>
        <cylinderGeometry args={[0.16, 0.26, 0.7, 8]} />
        <meshLambertMaterial color={SKIN} />
      </mesh>
      <group position={[side * 0.3, -0.5, 0.55]} rotation={[0.08, side * 0.12, 0]}>
        <mesh scale={[1.2, 0.28, 1.45]} castShadow>
          <cylinderGeometry args={[0.26, 0.32, 0.2, 8]} />
          <meshLambertMaterial color={SKIN_MID} />
        </mesh>
        {web(1.2, 0.9, TEAL)}
        {toes(0.55, 0.58, 4)}
      </group>
    </group>
  );
  const arm = (side: 1 | -1) => (
    <group position={[side * 0.88, 0.48, 0.62]} rotation={[0.4, 0, side * 0.4]}>
      <mesh position={[0, -0.04, 0.04]} rotation={[0.55, 0, 0]} castShadow>
        <cylinderGeometry args={[0.14, 0.2, 0.5, 8]} />
        <meshLambertMaterial color={SKIN_DARK} />
      </mesh>
      <mesh position={[0, -0.24, 0.3]} rotation={[1.05, 0, 0]} castShadow>
        <cylinderGeometry args={[0.1, 0.15, 0.42, 8]} />
        <meshLambertMaterial color={SKIN} />
      </mesh>
      <group position={[0, -0.38, 0.52]} rotation={[0.12, side * 0.12, 0]}>
        <mesh scale={[1.05, 0.26, 1.1]} castShadow>
          <cylinderGeometry args={[0.18, 0.22, 0.16, 7]} />
          <meshLambertMaterial color={SKIN_MID} />
        </mesh>
        {web(0.95, 0.58, TEAL)}
        {toes(0.45, 0.4, 3)}
      </group>
    </group>
  );
  // raised eye bump on TOP of the head, with a smaller amber disc + dark vertical slit
  const eyeBump = (side: 1 | -1, ref: typeof eyeL) => (
    <group position={[side * 0.48, 0.34, 0.1]}>
      <mesh castShadow>
        <latheGeometry args={[DOME_PTS, 14]} />
        <meshLambertMaterial color={SKIN_MID} />
      </mesh>
      {/* angry brow ridge hoods the front of the bump */}
      <mesh position={[0, 0.24, 0.14]} rotation={[1.05, side * 0.2, side * -0.15]} scale={[1.25, 1, 0.8]} castShadow>
        <cylinderGeometry args={[0.08, 0.14, 0.28, 8]} />
        <meshLambertMaterial color={SKIN_DARK} />
      </mesh>
      <mesh position={[side * 0.08, 0.2, 0.2]} rotation={[0.9, side * 0.35, 0]} castShadow>
        <coneGeometry args={[0.07, 0.16, 6]} />
        <meshLambertMaterial color={SKIN_DARK} />
      </mesh>
      {/* eye looks forward out of the bump */}
      <group position={[0, 0.14, 0.24]} rotation={[-0.15, side * -0.2, 0]}>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.1, 0.12, 0.07, 12]} />
          <meshLambertMaterial color={EYE_DARK} />
        </mesh>
        <group ref={ref} position={[0, 0, 0.04]}>
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.085, 0.085, 0.04, 14]} />
            <meshBasicMaterial color={EYE_GLOW} />
          </mesh>
          <mesh position={[0, 0, 0.015]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.05, 0.05, 0.03, 12]} />
            <meshBasicMaterial color={EYE_CORE} />
          </mesh>
          {/* dark vertical slit pupil */}
          <mesh position={[0, 0, 0.028]} scale={[0.28, 1.15, 0.4]}>
            <octahedronGeometry args={[0.07, 0]} />
            <meshBasicMaterial color={EYE_DARK} />
          </mesh>
        </group>
      </group>
    </group>
  );
  // a few clean fangs — upper hang down, lower stick up (cone defaults to +Y)
  const fangs = (y: number, z: number, dir: 1 | -1, xs: number[]) =>
    xs.map((x, i) => {
      const fang = Math.abs(x) > 0.28;
      const h = fang ? 0.18 : 0.1;
      return (
        <mesh key={i} position={[x, y + dir * (h * 0.42), z]} rotation={[dir === 1 ? Math.PI : 0, 0, 0]} castShadow>
          <coneGeometry args={[fang ? 0.045 : 0.028, h, 5]} />
          <meshLambertMaterial color={TOOTH} />
        </mesh>
      );
    });

  const spines = [
    [0, 1.12, 0.2, 0.16, 0.36],
    [0, 1.18, -0.08, 0.18, 0.46],
    [0, 1.16, -0.38, 0.18, 0.5],
    [0, 1.08, -0.68, 0.16, 0.42],
    [0, 0.96, -0.94, 0.13, 0.32],
  ] as const;

  return (
    <group ref={wrap} scale={FROG_SCALE} rotation={[0, Math.PI, 0]}>
      <group ref={root}>
        {rearLeg(1, legR)}
        {rearLeg(-1, legL)}
        <group ref={body} position={[0, 0.08, 0]}>
          {/* squat swamp body — long, low, not a ball */}
          <mesh position={[0, 0.0, -0.12]} scale={[1.12, 0.92, 1.45]} rotation={[0.06, 0, 0]} castShadow>
            <latheGeometry args={[BODY_PTS, 16]} />
            <meshLambertMaterial color={SKIN} />
          </mesh>
          {/* paler belly so the frog reads clearly */}
          <mesh position={[0, 0.14, 0.38]} scale={[0.95, 0.9, 0.9]} rotation={[0.4, 0, 0]}>
            <latheGeometry args={[BELLY_PTS, 14]} />
            <meshLambertMaterial color={BELLY} />
          </mesh>
          {/* ridge of spines down the back */}
          {spines.map((s, i) => (
            <mesh key={i} position={[s[0], s[1], s[2]]} rotation={[-0.4 - (s[2] < 0 ? 0.2 : 0), 0, 0]} castShadow>
              <coneGeometry args={[s[3], s[4], 6]} />
              <meshLambertMaterial color={i % 2 ? TEAL : SKIN_DARK} />
            </mesh>
          ))}
          {/* lighter mottled spots / warts + mossy algae accents */}
          {[
            [-0.55, 0.85, -0.1, 0.16, SPOT],
            [0.6, 0.82, -0.22, 0.18, SPOT],
            [-0.4, 0.92, -0.5, 0.14, MOSS],
            [0.38, 0.94, -0.7, 0.15, SPOT],
            [0.12, 0.88, -0.95, 0.13, MOSS],
            [-0.75, 0.55, 0.15, 0.13, TEAL],
            [0.78, 0.52, 0.08, 0.13, MOSS],
            [-0.2, 0.98, -0.28, 0.12, SPOT],
            [0.22, 0.7, 0.05, 0.11, MOSS],
          ].map((p, i) => (
            <mesh key={i} position={[p[0] as number, p[1] as number, p[2] as number]} rotation={[0.9, i * 0.7, 0.2]} castShadow>
              <coneGeometry args={[p[3] as number, (p[3] as number) * 0.45, 7]} />
              <meshLambertMaterial color={p[4] as string} />
            </mesh>
          ))}
          {arm(1)}
          {arm(-1)}
          {/* wide flat frog head with bulging eye bumps on top */}
          <group position={[0, 0.62, 0.72]}>
            <mesh position={[0, 0.02, 0.02]} scale={[1.28, 0.85, 1.12]} rotation={[0.08, 0, 0]} castShadow>
              <latheGeometry args={[HEAD_PTS, 16]} />
              <meshLambertMaterial color={SKIN} />
            </mesh>
            {eyeBump(1, eyeR)}
            {eyeBump(-1, eyeL)}
            {/* short blunt snout, not a long muzzle */}
            <mesh position={[0, 0.1, 0.42]} rotation={[1.2, 0, 0]} scale={[1.25, 0.7, 0.65]} castShadow>
              <latheGeometry args={[SNOUT_PTS, 12]} />
              <meshLambertMaterial color={SKIN_MID} />
            </mesh>
            {/* huge wide mouth line, almost ear to ear */}
            <mesh position={[0, 0.06, 0.7]} rotation={[Math.PI / 2, 0, 0]} scale={[3.2, 1, 0.45]}>
              <cylinderGeometry args={[0.2, 0.22, 0.14, 12]} />
              <meshLambertMaterial color={EYE_DARK} />
            </mesh>
            {/* a few clean upper fangs, kept inside the mouth */}
            {fangs(0.02, 0.70, 1, [-0.52, -0.22, 0.22, 0.52])}
            {/* lower jaw */}
            <group ref={jaw} position={[0, 0.0, 0.42]}>
              <mesh position={[0, -0.1, 0.24]} rotation={[0.18, 0, 0]} scale={[2.6, 0.28, 0.95]} castShadow>
                <cylinderGeometry args={[0.2, 0.26, 0.42, 10]} />
                <meshLambertMaterial color={SKIN_DARK} />
              </mesh>
              {fangs(-0.04, 0.4, -1, [-0.48, 0.48])}
            </group>
            {/* throat sac under the jaw — inflates big for the tell, thin glowing veins */}
            <group ref={throat} position={[0, -0.14, 0.55]}>
              <mesh geometry={THROAT_GEO} castShadow>
                <meshLambertMaterial color={THROAT} />
              </mesh>
              {VEIN_GEOS.map((g, i) => (
                <mesh key={i} geometry={g}>
                  <meshBasicMaterial color={VEIN} />
                </mesh>
              ))}
            </group>
            {/* tongue grows forward on the lash */}
            <group ref={tongue} position={[0, 0.06, 0.78]}>
              <mesh position={[0, 0, 1.15]} rotation={[Math.PI / 2, 0, 0]} castShadow>
                <cylinderGeometry args={[0.04, 0.085, 2.3, 8]} />
                <meshLambertMaterial color={TONGUE} />
              </mesh>
              <mesh position={[0, -0.01, 2.25]} rotation={[Math.PI / 2, 0, 0]}>
                <coneGeometry args={[0.07, 0.2, 6]} />
                <meshLambertMaterial color={TONGUE_TIP} />
              </mesh>
            </group>
          </group>
        </group>
      </group>
    </group>
  );
}
