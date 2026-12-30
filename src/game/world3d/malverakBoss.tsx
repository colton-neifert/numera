/**
 * MALVERAK_BOSS: the king in the castle keep, the last fight of the main story (Payton: a once-good king who got
 * greedy). Bloodless. Deep purple armor, a deep red cape, a tall gold crown with a glowing purple stone, and a big
 * greatsword. Same fight rules as every warden (FoeBody in WorldCanvas); this file is only body, name and tip.
 * Built facing +z and turned round (foes face -z here).
 * Poses: tell/hiss/yell = sword raised high over his head, crown stone flares (a swing is coming);
 * swipe = big chop forward; sit/lean = he kneels, leaning on the sword with the crown askew (hit him now);
 * guard = sword held across his chest; hurt = shakes.
 * NUM-61: the phase clock (malverakPhases.ts MALV) also drives him: he talks with his hands before the fight, melts
 * away into dust while the giant ghost (MalverakGhostFx below) is out, and in the breather he stands bent over with
 * his hands on his knees, chest heaving.
 */
import { useMemo, useRef, type MutableRefObject } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { FangPose, FighterAct } from "./n64";
import { MALV, moveTimes, SLAM_R, currentMove } from "./malverakPhases";
import { setThinWords } from "./overheadWords";
import { malverakGeos, MALV_LOOK, EYE_AT, LEG_STANCE_X, LEG_TOE_OUT } from "./malverakLook";
import { VioletFlames } from "./shadowCloneLook";

let TOON: THREE.DataTexture | null = null;
/** Three-step cel ramp for the bold cel-shaded look of Kal's reference. */
export function malvToonGradient() {
  if (TOON) return TOON;
  const d = new Uint8Array([70, 70, 70, 255, 150, 150, 150, 255, 215, 215, 215, 255, 255, 255, 255, 255]);
  TOON = new THREE.DataTexture(d, 4, 1, THREE.RGBAFormat);
  TOON.minFilter = TOON.magFilter = THREE.NearestFilter;
  TOON.needsUpdate = true;
  return TOON;
}

export const MALVERAK_NAME = "King Malverak";
export const MALVERAK_TIP =
  "It's King Malverak! Hop aside from his big fist smash. When he turns into a giant dust ghost you can still hit him, and when his claw flashes, hold your shield up! When he stops to catch his breath, hit him hard.";

const IRON = "#451977"; // Deep purple armor, matching the arguing skeletons (shadowCloneLook.tsx).
const IRON_LIGHT = "#7c38c5";
const CAPE = "#7a1d2c";
const CAPE_TRIM = "#c9a227";
const GOLD = "#e8c040";
const STONE = "#b070ff";
const SKIN = "#d9a77e";

/** Smaller dark near-black purple flames licking off Malverak's shoulders, upper back and outer arms (torso space). */
const MALV_FLAME_SPOTS = [
  // Bases sit inside the body so each flame grows out of the skin instead of floating beside it.
  { x: -0.56, y: 0.66, z: -0.12, w: 0.32, h: 0.62 }, // left shoulder/deltoid
  { x:  0.56, y: 0.66, z: -0.12, w: 0.32, h: 0.62 }, // right shoulder/deltoid
  { x: -0.30, y: 0.74, z: -0.20, w: 0.30, h: 0.58 }, // left upper trap/collar back
  { x:  0.30, y: 0.74, z: -0.20, w: 0.30, h: 0.58 }, // right upper trap/collar back
  { x:  0.00, y: 0.62, z: -0.30, w: 0.34, h: 0.62 }, // center upper back
  { x:  0.00, y: 0.30, z: -0.32, w: 0.30, h: 0.50 }, // lower back
] as const;
/** Arm flames, in arm space, so they stay on the arm through the tell, swipe and guard. */
const MALV_ARM_FLAME_R = [
  { x: 0.26, y: -0.10, z: -0.08, w: 0.22, h: 0.42 },
  { x: 0.34, y: -0.52, z: -0.06, w: 0.18, h: 0.34 },
] as const;
const MALV_ARM_FLAME_L = [
  { x: -0.26, y: -0.10, z: -0.08, w: 0.22, h: 0.42 },
  { x: -0.34, y: -0.52, z: -0.06, w: 0.18, h: 0.34 },
] as const;
/** Cape-hem flames, in cape-group space, rooted on the cloth near the torn hem. */
const MALV_CAPE_FLAME_SPOTS = [
  { x: 1.05, y: -1.28, z: -0.50, w: 0.28, h: 0.42 },
  { x: -0.42, y: -1.38, z: -0.52, w: 0.26, h: 0.40 },
] as const;


let SKIN_MAT: THREE.MeshToonMaterial | null = null;
/** Shared purple-skin material with a dark ink-like silhouette (grazing angles darken). No extra triangles. */
function malvSkinMaterial() {
  if (SKIN_MAT) return SKIN_MAT;
  const m = new THREE.MeshToonMaterial({ color: "#ffffff", gradientMap: malvToonGradient(), vertexColors: true });
  m.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <dithering_fragment>",
      `float malvNdv = abs(dot(normalize(normal), normalize(vViewPosition)));
       float malvInk = 1.0 - smoothstep(0.18, 0.48, malvNdv);
       gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.03, 0.006, 0.06), malvInk * 0.88);
       #include <dithering_fragment>`,
    );
  };
  m.customProgramCacheKey = () => "malv-ink";
  SKIN_MAT = m;
  return m;
}

export function MalverakBoss({ pose = "walk", poseRef, act, seed = 0 }: { pose?: FangPose; poseRef?: MutableRefObject<FangPose>; act?: FighterAct; seed?: number }) {
  const root = useRef<THREE.Group>(null);
  const torso = useRef<THREE.Group>(null);
  const head = useRef<THREE.Group>(null);
  const crown = useRef<THREE.Group>(null);
  const gem = useRef<THREE.MeshBasicMaterial>(null);
  const armR = useRef<THREE.Group>(null);
  const armL = useRef<THREE.Group>(null);
  const legR = useRef<THREE.Group>(null);
  const legL = useRef<THREE.Group>(null);
  const cape = useRef<THREE.Group>(null);
  const breath = useRef<THREE.Mesh>(null);
  const feel = useRef({ phase: seed * 0.9, up: 0, chop: 0, kneel: 0, guard: 0, shake: 0, puff: 0, talk: 0, tb: 0 });

  useFrame((_, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05);
    const f = feel.current;
    const now = poseRef?.current ?? pose;
    const stride = now === "chase" || now === "gallop" ? 9 : now === "walk" || now === "swipe" ? 5 : now === "tell" || now === "hiss" || now === "yell" ? 10 : 1.5;
    f.phase += dt * stride;
    const warn = (now === "tell" || now === "hiss" || now === "yell") && MALV.fight?.state !== "breather";
    const tired = now === "sit" || now === "lean";
    const ease = (v: number, to: number, k: number) => v + (to - v) * Math.min(1, dt * k);
    f.up = ease(f.up, warn ? 1 : 0, 8);
    f.chop = ease(f.chop, now === "swipe" ? 1 : 0, 16);
    f.kneel = ease(f.kneel, tired ? 1 : 0, 6);
    f.guard = ease(f.guard, now === "guard" ? 1 : 0, 9);
    f.shake = act === "hurt" ? 1 : ease(f.shake, 0, 9);
    // NUM-61: hands-on-knees breather and talking hands (malverakPhases.ts).
    const fight = MALV.fight;
    f.puff = ease(f.puff, fight?.state === "breather" ? 1 : 0, 5);
    f.talk = ease(f.talk, fight?.state === "intro" && fight.introI >= 0 ? 1 : 0, 5);
    f.tb += dt;
    const heave = Math.sin(f.tb * 6.5);
    const morph = fight?.morph ?? 0;
    const t = f.phase;
    const walking = stride > 3 && !warn;
    if (root.current) {
      root.current.position.y = -f.kneel * 0.55 - f.puff * 0.16 + (walking ? Math.abs(Math.sin(t)) * 0.06 : Math.sin(t * 1.3) * 0.015);
      root.current.rotation.z = f.shake * Math.sin(t * 36) * 0.06;
      // Melts into dust as the ghost rises (shrinks and sinks), pours back out of it when the ghost falls.
      const k = 1 - Math.min(1, morph * 1.15);
      root.current.scale.set(Math.max(0.001, 0.4 + k * 0.6), Math.max(0.001, k), Math.max(0.001, 0.4 + k * 0.6));
      root.current.visible = k > 0.02;
    }
    if (torso.current) {
      torso.current.rotation.x = f.chop * 0.5 - f.up * 0.25 + f.kneel * 0.38 + f.puff * (0.78 + heave * 0.06);
      torso.current.rotation.z = walking ? Math.sin(t) * 0.05 : 0;
      torso.current.scale.y = 1 + f.puff * heave * 0.035;
    }
    if (head.current) {
      // Breather: the head rides down and forward with the bent chest (on the neck), tipped up to watch you.
      head.current.rotation.x = f.kneel * 0.35 - f.up * 0.15 - f.puff * 0.3 + f.talk * Math.sin(f.tb * 5) * 0.05;
      head.current.position.y = 2.2 - f.puff * 0.36;
      head.current.position.z = 0.02 + f.puff * 0.58;
      // The head is not inside the torso group, so when the chest leans (swipe, tell, kneel) the head
      // rides around the torso pivot with the neck and tips with it; otherwise the neck pulls away.
      const lean = f.chop * 0.5 - f.up * 0.25 + f.kneel * 0.38;
      const hy = 0.95, hz = 0.02;
      const cl = Math.cos(lean), sl = Math.sin(lean);
      head.current.position.y += hy * cl - hz * sl - hy;
      head.current.position.z += hy * sl + hz * cl - hz;
      head.current.rotation.x += f.chop * 0.5 - f.up * 0.25;
    }
    if (breath.current) {
      const u = (f.tb * 1.1) % 1;
      breath.current.visible = f.puff > 0.3;
      breath.current.scale.setScalar(0.05 + u * 0.2 * f.puff);
      breath.current.position.set(0, -0.12, 0.38 + u * 0.35);
      (breath.current.material as THREE.MeshBasicMaterial).opacity = 0.5 * (1 - u) * f.puff;
    }
    // Keep the crown seated on top of the head when the head tips back (roar / yell), so it never slides over the eyes.
    if (crown.current) {
      crown.current.rotation.z = f.kneel * 0.5 + f.shake * Math.sin(t * 30) * 0.15;
      if (head.current) crown.current.rotation.x = -head.current.rotation.x;
    }
    if (gem.current) gem.current.color.set(STONE).multiplyScalar(1 + f.up * 1.2 + Math.sin(t * 0.8) * 0.1);
    // right arm holds the greatsword: over the head for the tell, chopping forward on the swipe
    // Breather: both arms hang down and forward from the bent body so the hands rest on the knees.
    if (armR.current) {
      armR.current.rotation.x = (-0.2 - f.up * 2.8 - f.chop * 1.0 - f.guard * 1.3 + (walking ? Math.sin(t) * 0.25 : 0) + f.kneel * 0.9) * (1 - f.puff) + f.puff * (-0.72 + heave * 0.04) - f.talk * 0.5;
      armR.current.rotation.z = (0.04 - f.guard * 0.4) * (1 - f.puff) + f.puff * 0.16;
    }
    if (armL.current) {
      armL.current.rotation.x = (-0.15 - f.up * 2.2 - f.chop * 0.9 - f.guard * 1.3 + (walking ? -Math.sin(t) * 0.25 : 0) + f.kneel * 0.5) * (1 - f.puff) + f.puff * (-0.72 + heave * 0.04) - f.talk * (1.1 + Math.sin(f.tb * 3.2) * 0.35);
      armL.current.rotation.z = (-0.04 + f.guard * 0.4) * (1 - f.puff) - f.puff * 0.16 + f.talk * 0.3;
    }
    // The legs hang from the torso, so in the breather they turn back against its bend (they stay planted, knees soft).
    const bend = f.puff * (0.78 + heave * 0.06);
    if (legR.current) legR.current.rotation.x = (walking ? Math.sin(t) * 0.45 : 0) - f.kneel * 1.5 - bend + f.puff * 0.2;
    if (legL.current) legL.current.rotation.x = (walking ? -Math.sin(t) * 0.45 : 0) - f.kneel * 0.3 - bend + f.puff * 0.2;
    if (cape.current) cape.current.rotation.x = 0.12 + (walking ? Math.abs(Math.sin(t)) * 0.12 : 0) + f.up * 0.25;
  });

  // NUM-201: Kal's purple Hulk king (malverakLook.ts). Same joints, refs and animation as before.
  const G = malverakGeos();
  const C = MALV_LOOK;
  const grad = malvToonGradient();

  return (
    <group rotation={[0, Math.PI, 0]} name="malverakShared">
      <group ref={root}>
        <group ref={torso} position={[0, 1.25, 0]}>
          {/* darker enemy-style violet flames licking off his shoulders, back and arms */}
          <VioletFlames seed={2.3} dark spots={MALV_FLAME_SPOTS} />
          {/* bare sculpted purple muscles with baked hand-painted cel vertex colors */}
          <mesh geometry={G.torsoSkin} castShadow material={malvSkinMaterial()} />
          {/* sweeping torn cape with real 3D folds and gold trim */}
          <group ref={cape} position={[0, 0.6, -0.28]}>
            <VioletFlames seed={4.1} dark spots={MALV_CAPE_FLAME_SPOTS} />
            <mesh geometry={G.cape} castShadow>
              <meshToonMaterial color="#ffffff" gradientMap={grad} side={THREE.DoubleSide} vertexColors />
            </mesh>
            <mesh geometry={G.capeTrim}>
              <meshToonMaterial color={C.gold} gradientMap={grad} />
            </mesh>
          </group>
          {/* open pointed collar wings behind/beside neck */}
          <mesh geometry={G.collar} castShadow>
            <meshToonMaterial color={C.cape} gradientMap={grad} side={THREE.DoubleSide} />
          </mesh>
          <mesh geometry={G.collarTrim}>
            <meshToonMaterial color={C.gold} gradientMap={grad} />
          </mesh>
          {/* gold-edged shoulder mantle & diagonal upper-chest strap */}
          <mesh geometry={G.drape} castShadow>
            <meshToonMaterial color={C.cape} gradientMap={grad} />
          </mesh>
          <mesh geometry={G.drapeTrim}>
            <meshToonMaterial color={C.gold} gradientMap={grad} />
          </mesh>
          {/* off-centre round gold clasp with glowing purple gem */}
          <mesh geometry={G.claspGold}>
            <meshToonMaterial color={C.gold} gradientMap={grad} />
          </mesh>
          <mesh position={G.claspAt} scale={[1, 1, 0.6]}>
            <sphereGeometry args={[0.052, 12, 8]} />
            <meshBasicMaterial color={C.gem} toneMapped={false} />
          </mesh>
          {/* sculpted gold-and-purple belt with huge diamond gem */}
          <mesh geometry={G.beltBand}>
            <meshToonMaterial color={C.gold} gradientMap={grad} />
          </mesh>
          <mesh geometry={G.beltGold}>
            <meshToonMaterial color={C.gold} gradientMap={grad} />
          </mesh>
          <mesh geometry={G.beltPlate}>
            <meshToonMaterial color={C.gold} gradientMap={grad} />
          </mesh>
          <mesh position={[0, G.beltGemY, G.beltGemZ]} scale={[1, 1.22, 0.45]}>
            <octahedronGeometry args={[0.132, 0]} />
            <meshBasicMaterial color={C.gem} toneMapped={false} />
          </mesh>
          {/* split purple waist cloth edged in gold so strong purple thighs show */}
          <mesh geometry={G.waistCloth} castShadow>
            <meshToonMaterial color={C.cloth} gradientMap={grad} side={THREE.DoubleSide} vertexColors />
          </mesh>
          <mesh geometry={G.waistTrim}>
            <meshToonMaterial color={C.gold} gradientMap={grad} />
          </mesh>
          {/* right arm + giant sculpted fist (no sword; empty group kept for pose-contract test) */}
          <group ref={armR} position={[0.52, 0.55, 0]} rotation={[0, 0, 0.04]}>
            <VioletFlames seed={3.2} dark spots={MALV_ARM_FLAME_R} />
            <mesh geometry={G.arm[1]} castShadow material={malvSkinMaterial()} />
            <group position={[0, -0.55, 0]} rotation={[0.25, 0, 0]}>
              <mesh geometry={G.cuff[1]} castShadow>
                <meshToonMaterial color={C.cuff} gradientMap={grad} />
              </mesh>
              <mesh geometry={G.cuffGold[1]}>
                <meshToonMaterial color={C.gold} gradientMap={grad} />
              </mesh>
              <mesh position={G.cuffGemAt[1]} scale={[0.55, 2.1, 1.6]}>
                <octahedronGeometry args={[0.06, 0]} />
                <meshBasicMaterial color={C.gem} toneMapped={false} />
              </mesh>
              <mesh geometry={G.fist[1]} position={[0, -0.55, 0]} castShadow material={malvSkinMaterial()} />
              <group position={[0, -0.55, 0]} rotation={[-1.25, 0, 0]}></group>
            </group>
          </group>
          {/* left arm + giant sculpted fist */}
          <group ref={armL} position={[-0.52, 0.55, 0]} rotation={[0, 0, -0.04]}>
            <VioletFlames seed={3.7} dark spots={MALV_ARM_FLAME_L} />
            <mesh geometry={G.arm[0]} castShadow material={malvSkinMaterial()} />
            <group position={[0, -0.55, 0]} rotation={[0.25, 0, 0]}>
              <mesh geometry={G.cuff[0]} castShadow>
                <meshToonMaterial color={C.cuff} gradientMap={grad} />
              </mesh>
              <mesh geometry={G.cuffGold[0]}>
                <meshToonMaterial color={C.gold} gradientMap={grad} />
              </mesh>
              <mesh position={G.cuffGemAt[0]} scale={[0.55, 2.1, 1.6]}>
                <octahedronGeometry args={[0.06, 0]} />
                <meshBasicMaterial color={C.gem} toneMapped={false} />
              </mesh>
              <mesh geometry={G.fist[0]} position={[0, -0.55, 0]} castShadow material={malvSkinMaterial()} />
            </group>
          </group>
          {/* legs: bare sculpted muscular purple thighs and heavy royal boots */}
          {[
            { ref: legR, x: 0.2 },
            { ref: legL, x: -0.2 },
          ].map((l, i) => (
            <group key={i} ref={l.ref} position={[Math.sign(l.x) * LEG_STANCE_X, -0.32, 0]} rotation={[0, Math.sign(l.x) * LEG_TOE_OUT, 0]}>
              <mesh geometry={G.leg} castShadow material={malvSkinMaterial()} />
              <group position={[0, -0.6, 0]}>
                <mesh geometry={G.boot} castShadow material={malvSkinMaterial()} />
            </group>
            {/* hip cloth wrapped round this thigh, moving with this leg */}
            <mesh geometry={l.x > 0 ? G.waistSideR : G.waistSideL} castShadow>
              <meshToonMaterial color={C.cloth} gradientMap={grad} side={THREE.DoubleSide} vertexColors />
            </mesh>
            <mesh geometry={l.x > 0 ? G.waistSideRTrim : G.waistSideLTrim}>
              <meshToonMaterial color={C.gold} gradientMap={grad} />
            </mesh>
            </group>
          ))}
        </group>
        {/* head: square jaw, angry brow, glowing white-violet eyes, wide yelling mouth with two rows of teeth, spiky dark hair, seated gold crown */}
        <group ref={head} position={[0, 2.2, 0.02]}>
          <mesh geometry={G.head} castShadow material={malvSkinMaterial()} />
          <mesh geometry={G.hair}>
            <meshToonMaterial color={C.hair} gradientMap={grad} />
          </mesh>
          {G.brows.map((g, i) => (
            <mesh key={i} geometry={g} castShadow>
              <meshToonMaterial color={C.brow} gradientMap={grad} />
            </mesh>
          ))}
          {EYE_AT.map(([x, y, z], i) => (
            <group key={i} position={[x, y, z + 0.01]} rotation={[0, 0, i === 0 ? -0.25 : 0.25]}>
              {/* small soft violet halo that fades out, no disc edge */}
              <mesh scale={[2.3, 1.2, 0.4]} position={[0, 0, -0.004]}>
                <planeGeometry args={[0.1, 0.1]} />
                <meshBasicMaterial map={eyeHalo()} transparent opacity={0.7} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
              </mesh>
              {/* sharp slanted white-violet eye */}
              <mesh scale={[2.0, 0.62, 0.3]}>
                <sphereGeometry args={[0.04, 12, 8]} />
                <meshBasicMaterial color="#efe6ff" toneMapped={false} />
              </mesh>
            </group>
          ))}
          <mesh geometry={G.mouth}>
            <meshLambertMaterial color={C.mouth} />
          </mesh>
          <mesh geometry={G.teeth}>
            <meshLambertMaterial color={C.teeth} />
          </mesh>
          <mesh geometry={G.lips}>
            <meshToonMaterial color={C.skinDeep} gradientMap={grad} />
          </mesh>
          {/* NUM-61: puffs of breath while he pants in the breather */}
          <mesh ref={breath} visible={false}>
            <sphereGeometry args={[1, 8, 6]} />
            <meshBasicMaterial color="#f2f0ff" transparent opacity={0} depthWrite={false} />
          </mesh>
          <group ref={crown} position={[0, 0.245, 0]}>
            <mesh geometry={G.crown} castShadow>
              <meshToonMaterial color={C.gold} gradientMap={grad} />
            </mesh>
            <mesh position={[0, 0.072, 0.208]} scale={[0.9, 1.35, 0.45]}>
              <octahedronGeometry args={[0.044, 0]} />
              <meshBasicMaterial ref={gem} color={STONE} toneMapped={false} />
            </mesh>
          </group>
        </group>
      </group>
    </group>
  );
}

/**
 * NUM-61: the REALLY BIG dust ghost (about 8 m tall, drawn at 0.82 so ~6.8 m), drawn in world space where he stands (MALV), plus the dust
 * wave ring, the slam circle and the words over his head. iPad budget: ~14 meshes, one Points cloud (160 dust
 * motes, one draw call), one sprite each for the glint and the words. Built facing -z (foes face -z).
 */
const DUST_N = 160;
const GHOST_DARK = "#3a2452";
const GHOST_GLOW = "#9a5cff";
let glintTex: THREE.CanvasTexture | null = null;
let moteTex: THREE.CanvasTexture | null = null;
/** Soft round dust mote (the Points cloud would draw hard squares without it). */
function moteTexture() {
  if (moteTex || typeof document === "undefined") return moteTex;
  const c = document.createElement("canvas");
  c.width = c.height = 32;
  const g = c.getContext("2d")!;
  const r = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  r.addColorStop(0, "rgba(255,255,255,1)");
  r.addColorStop(0.5, "rgba(255,255,255,0.55)");
  r.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = r;
  g.fillRect(0, 0, 32, 32);
  moteTex = new THREE.CanvasTexture(c);
  return moteTex;
}
let haloTex: THREE.CanvasTexture | null = null;
/** Soft violet halo around the eye that fades out to nothing, so it has no disc or ring edge. */
function eyeHalo() {
  if (haloTex || typeof document === "undefined") return haloTex;
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d")!;
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, "rgba(214,190,255,0.95)");
  r.addColorStop(0.35, "rgba(180,140,255,0.45)");
  r.addColorStop(1, "rgba(150,100,255,0)");
  g.fillStyle = r;
  g.fillRect(0, 0, 64, 64);
  haloTex = new THREE.CanvasTexture(c);
  return haloTex;
}
function glintTexture() {
  if (glintTex || typeof document === "undefined") return glintTex;
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d")!;
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, "rgba(255,255,255,1)");
  r.addColorStop(0.25, "rgba(255,240,200,0.9)");
  r.addColorStop(1, "rgba(255,220,160,0)");
  g.fillStyle = r;
  g.fillRect(0, 0, 64, 64);
  g.fillStyle = "rgba(255,255,255,0.95)";
  g.fillRect(30, 0, 4, 64);
  g.fillRect(0, 30, 64, 4);
  glintTex = new THREE.CanvasTexture(c);
  return glintTex;
}

export function MalverakGhostFx() {
  const g = useRef<THREE.Group>(null);
  const robeMat = useRef<THREE.MeshLambertMaterial>(null);
  const armR = useRef<THREE.Group>(null);
  const armL = useRef<THREE.Group>(null);
  const glint = useRef<THREE.Sprite>(null);
  const dust = useRef<THREE.Points>(null);
  const ring = useRef<THREE.Mesh>(null);
  const slam = useRef<THREE.Mesh>(null);
  const words = useRef<THREE.Sprite>(null);
  const t = useRef(0);
  const swing = useRef({ r: 0, l: 0 });
  const dustGeo = useMemo(() => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(DUST_N * 3), 3));
    return geo;
  }, []);
  const seeds = useMemo(() => Array.from({ length: DUST_N }, (_, i) => ({ a: (i * 2.399) % (Math.PI * 2), h: ((i * 0.618) % 1) * 8.2, r: 1.2 + ((i * 0.37) % 1) * 1.9, s: 0.6 + ((i * 0.73) % 1) * 0.9 })), []);
  const wordsMat = useMemo(() => new THREE.SpriteMaterial({ transparent: true, depthWrite: false, fog: false }), []);
  const glintMat = useMemo(() => new THREE.SpriteMaterial({ map: glintTexture(), color: "#fff6dc", transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }), []);
  useFrame((_, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05);
    t.current += dt;
    const f = MALV.fight;
    const m = f?.morph ?? 0;
    const T = t.current;
    if (g.current) {
      const pop = m <= 0 ? 0 : m >= 1 ? 1 : 1 - Math.pow(1 - m, 3) * (1 - 2.2 * m * (1 - m));
      g.current.visible = m > 0.01;
      const hit = MALV.now - MALV.hitT < 0.14 ? 1 : 0;
      const reel = f && f.staggerT > 0 ? f.staggerT : 0;
      g.current.position.set(MALV.x, MALV.y + 0.2 + Math.sin(T * 1.4) * 0.18, MALV.z);
      g.current.rotation.set(-reel * 0.18, MALV.yaw, Math.sin(T * 0.9) * 0.03);
      const s = Math.max(0.001, pop * 0.82 * (1 - hit * 0.05)); // ~6.8 m: towering, but his eyes and crown stay in the fight camera
      g.current.scale.set(s, s, s);
      if (robeMat.current) {
        robeMat.current.emissive.set(hit ? "#e8dcff" : "#180a28");
        robeMat.current.opacity = 0.86 - (1 - m) * 0.4;
      }
    }
    // Arms: the right claw rises on a heavy wind-up (glint) and smashes down on the strike; both rise for a slam,
    // both open wide for a volley or a dust wave.
    const mv = f ? currentMove(f) : null;
    let wr = 0;
    let wl = 0;
    if (f && mv) {
      const tm = moveTimes(mv, f.phase);
      const u = f.stage === "wind" ? Math.min(1, f.stageT / tm.wind) : 0;
      if (mv === "heavy") wr = f.stage === "wind" ? 2.6 * u : f.stage === "strike" ? -0.6 : 0;
      else if (mv === "slam") wr = wl = f.stage === "wind" ? 2.4 * u : f.stage === "strike" ? -0.8 : 0;
      else wr = wl = f.stage === "wind" ? 1.2 * u : 0;
    }
    const k = Math.min(1, dt * 12);
    swing.current.r += (wr - swing.current.r) * k;
    swing.current.l += (wl - swing.current.l) * k;
    if (armR.current) {
      armR.current.rotation.x = -0.3 - swing.current.r;
      armR.current.rotation.z = -0.35 - (mv === "volley" || mv === "sweep" ? swing.current.r * 0.4 : 0) + Math.sin(T * 1.7) * 0.05;
    }
    if (armL.current) {
      armL.current.rotation.x = -0.3 - swing.current.l;
      armL.current.rotation.z = 0.35 + (mv === "volley" || mv === "sweep" ? swing.current.l * 0.4 : 0) - Math.sin(T * 1.5) * 0.05;
    }
    if (glint.current) {
      const a = MALV.glint;
      glint.current.visible = a > 0.02 && m > 0.5;
      glint.current.material.opacity = Math.min(1, a * 1.6);
      glint.current.scale.setScalar(0.6 + a * 1.8 + Math.sin(T * 30) * 0.15 * a);
      glint.current.material.rotation = T * 2;
    }
    // Swirling dust round the body.
    if (dust.current) {
      dust.current.visible = m > 0.05;
      const arr = (dustGeo.getAttribute("position") as THREE.BufferAttribute).array as Float32Array;
      for (let i = 0; i < DUST_N; i++) {
        const q = seeds[i]!;
        const h = (q.h + T * 0.9 * q.s) % 8.2;
        const a = q.a + T * q.s * 1.2 + h * 0.5;
        const r = q.r * (1.1 - h / 12) * (0.5 + m * 0.5);
        arr[i * 3] = Math.cos(a) * r;
        arr[i * 3 + 1] = h;
        arr[i * 3 + 2] = Math.sin(a) * r;
      }
      (dustGeo.getAttribute("position") as THREE.BufferAttribute).needsUpdate = true;
    }
    // Dust wave ring (world space, flat on the floor).
    if (ring.current) {
      const r = f?.ringR ?? -1;
      ring.current.visible = r > 0.2;
      if (r > 0.2) {
        ring.current.position.set(MALV.x, MALV.y + 0.12, MALV.z);
        ring.current.scale.set(r, r, 1);
        (ring.current.material as THREE.MeshBasicMaterial).opacity = 0.75 * (1 - r / 18);
      }
    }
    if (slam.current) {
      const sp = f?.slam;
      slam.current.visible = Boolean(sp);
      if (sp && f) {
        const tm = moveTimes("slam", f.phase);
        const u = f.stage === "wind" ? Math.min(1, f.stageT / tm.wind) : 1;
        slam.current.position.set(sp.x, MALV.y + 0.1, sp.z);
        slam.current.scale.set(SLAM_R * (0.4 + u * 0.6), SLAM_R * (0.4 + u * 0.6), 1);
        (slam.current.material as THREE.MeshBasicMaterial).opacity = f.stage === "strike" ? 0.9 : 0.3 + 0.35 * Math.abs(Math.sin(T * 12));
      }
    }
    if (words.current) {
      words.current.position.set(MALV.x, MALV.y + 4.1, MALV.z);
      setThinWords(words.current, MALV.words, MALV.wordsA, 0.55, "#f3e6ff");
    }
  });
  return (
    <group>
      <group ref={g} visible={false}>
        {/* long tattered robe of dark dust, wide at the floor */}
        <mesh position={[0, 0, 0]}>
          <latheGeometry args={[[new THREE.Vector2(2.5, 0), new THREE.Vector2(2.1, 1.2), new THREE.Vector2(1.5, 3.2), new THREE.Vector2(1.6, 4.8), new THREE.Vector2(1.9, 5.4), new THREE.Vector2(1.1, 6.0), new THREE.Vector2(0.5, 6.2)], 14]} />
          <meshLambertMaterial ref={robeMat} color={GHOST_DARK} emissive="#180a28" transparent opacity={0.86} side={THREE.DoubleSide} />
        </mesh>
        {/* glowing heart of stolen light in the chest */}
        <mesh position={[0, 4.6, -0.9]}>
          <sphereGeometry args={[0.55, 10, 8]} />
          <meshBasicMaterial color={GHOST_GLOW} transparent opacity={0.55} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
        </mesh>
        {/* hooded head, burning eyes */}
        <mesh position={[0, 6.7, 0]} scale={[1, 1.1, 1]}>
          <sphereGeometry args={[0.95, 12, 10]} />
          <meshLambertMaterial color="#1c1028" emissive="#24103a" />
        </mesh>
        {[-1, 1].map((sd) => (
          <mesh key={sd} position={[sd * 0.34, 6.78, -0.86]} scale={[1.3, 0.7, 0.6]}>
            <sphereGeometry args={[0.15, 8, 6]} />
            <meshBasicMaterial color="#e2b8ff" toneMapped={false} />
          </mesh>
        ))}
        {/* a ghostly copy of his crown */}
        <group position={[0, 7.65, 0]}>
          <mesh>
            <cylinderGeometry args={[0.78, 0.86, 0.3, 12, 1, true]} />
            <meshBasicMaterial color={GOLD} transparent opacity={0.7} side={THREE.DoubleSide} toneMapped={false} />
          </mesh>
          {[0, 1, 2, 3, 4].map((i) => {
            const a = (i / 5) * Math.PI * 2;
            return (
              <mesh key={i} position={[Math.sin(a) * 0.78, 0.4, Math.cos(a) * 0.78]}>
                <coneGeometry args={[0.18, 0.7, 5]} />
                <meshBasicMaterial color={GOLD} transparent opacity={0.7} toneMapped={false} />
              </mesh>
            );
          })}
        </group>
        {/* huge claw arms */}
        {[
          { ref: armR, x: 1.9 },
          { ref: armL, x: -1.9 },
        ].map((a, i) => (
          <group key={i} ref={a.ref} position={[a.x, 5.3, 0]}>
            <mesh position={[0, -1.6, 0]}>
              <cylinderGeometry args={[0.55, 0.25, 3.2, 8]} />
              <meshLambertMaterial color={GHOST_DARK} emissive="#180a28" transparent opacity={0.85} />
            </mesh>
            {[-1, 0, 1].map((c) => (
              <mesh key={c} position={[c * 0.22, -3.5, -0.12]} rotation={[Math.PI + 0.35, 0, c * 0.25]}>
                <coneGeometry args={[0.13, 0.9, 5]} />
                <meshLambertMaterial color="#120a1c" emissive="#5a2a8a" />
              </mesh>
            ))}
            {i === 0 ? <sprite ref={glint} material={glintMat} position={[0, -3.6, -0.4]} visible={false} renderOrder={21} /> : null}
          </group>
        ))}
        <points ref={dust} geometry={dustGeo}>
          <pointsMaterial map={moteTexture()} color="#8a62b0" size={0.55} transparent opacity={0.75} depthWrite={false} sizeAttenuation />
        </points>
      </group>
      <mesh ref={ring} rotation={[-Math.PI / 2, 0, 0]} visible={false}>
        <ringGeometry args={[0.86, 1, 48]} />
        <meshBasicMaterial color="#b070ff" transparent opacity={0.7} blending={THREE.AdditiveBlending} depthWrite={false} side={THREE.DoubleSide} toneMapped={false} />
      </mesh>
      <mesh ref={slam} rotation={[-Math.PI / 2, 0, 0]} visible={false}>
        <circleGeometry args={[1, 32]} />
        <meshBasicMaterial color="#c050ff" transparent opacity={0.4} depthWrite={false} toneMapped={false} />
      </mesh>
      <sprite ref={words} material={wordsMat} visible={false} renderOrder={20} />
    </group>
  );
}
